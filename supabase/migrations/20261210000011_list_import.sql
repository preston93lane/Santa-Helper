-- Importing whole shopping lists (Amazon wish lists, registries, pasted lists, CSV) with how many
-- of each is wanted.

-- Your own wish list now says how many you'd like of each thing
alter table public.my_wishes
  add column if not exists quantity int not null default 1 check (quantity between 1 and 99);

create or replace function public.my_list_for_token(p_token text)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'name', coalesce(p.display_name, 'Your friend'),
    'items', coalesce((
      select json_agg(json_build_object('id', w.id, 'title', w.title, 'url', w.url, 'notes', w.notes, 'price', w.price, 'quantity', w.quantity) order by w.created_at)
      from my_wishes w where w.owner_id = s.owner_id
    ), '[]'::json)
  )
  from my_wish_shares s
  left join profiles p on p.id = s.owner_id
  where s.token = p_token
$$;

create or replace function public.published_lists_for(p_recipient uuid)
returns json language plpgsql stable security definer set search_path = public as $$
declare v_key text;
begin
  if auth.uid() is null or not public.is_recipient_member(p_recipient) then return '[]'::json; end if;
  select public.phone_key(phone) into v_key from recipients where id = p_recipient;
  if v_key is null then return '[]'::json; end if;
  return coalesce((
    select json_agg(json_build_object(
      'name', coalesce(p.display_name, 'Someone'),
      'items', coalesce((
        select json_agg(json_build_object('id', w.id, 'title', w.title, 'url', w.url, 'notes', w.notes, 'price', w.price, 'quantity', w.quantity) order by w.created_at)
        from my_wishes w where w.owner_id = p.id
      ), '[]'::json)
    ))
    from profiles p
    where p.list_published and public.phone_key(p.phone) = v_key and p.id <> auth.uid()
  ), '[]'::json);
end $$;

-- The person you texted can send a whole list at once. Each item: title, url, notes, price, qty.
-- More than one wanted turns on "more than one is welcome" with that many.
create or replace function public.add_wishes(p_token text, p_items jsonb)
returns int language plpgsql volatile security definer set search_path = public as $$
declare v_rid uuid; v_count int; v_added int := 0; v_item jsonb; v_title text; v_url text; v_qty int; v_price numeric;
begin
  select recipient_id into v_rid from wish_links where token = p_token and not revoked;
  if v_rid is null then raise exception 'This link is no longer active'; end if;
  if jsonb_typeof(p_items) <> 'array' then raise exception 'Nothing to add'; end if;
  select count(*) into v_count from gifts where recipient_id = v_rid and added_by_recipient;
  for v_item in select * from jsonb_array_elements(p_items) loop
    exit when v_count + v_added >= 200;
    v_url := nullif(trim(v_item ->> 'url'), '');
    if v_url !~* '^https?://' then v_url := null; end if;
    v_title := left(coalesce(nullif(trim(v_item ->> 'title'), ''), regexp_replace(coalesce(v_url, ''), '^https?://(www\.)?([^/]+).*$', '\2')), 200);
    continue when coalesce(v_title, '') = '';
    v_qty := case when (v_item ->> 'qty') ~ '^\d{1,2}$' then least(greatest((v_item ->> 'qty')::int, 1), 99) else 1 end;
    v_price := case when (v_item ->> 'price') ~ '^\d{1,6}(\.\d{1,2})?$' then (v_item ->> 'price')::numeric end;
    insert into gifts (recipient_id, title, url, notes, price, status, added_by_recipient, created_by, want_many, want_count)
    values (v_rid, v_title, left(v_url, 2000), left(nullif(trim(v_item ->> 'notes'), ''), 1000), v_price, 'idea', true, null, v_qty > 1, case when v_qty > 1 then v_qty end);
    v_added := v_added + 1;
  end loop;
  if v_added = 0 and v_count >= 200 then raise exception 'This list is full'; end if;
  return v_added;
end $$;

revoke all on function public.add_wishes(text, jsonb) from public;
grant execute on function public.add_wishes(text, jsonb) to anon, authenticated;
