-- Publish your own wish list to everyone who has your phone number in their people.
-- You type your number and flip a switch on My list. Anyone whose people include that number
-- sees your list on that person's page. Off by default; you can see who has your number.

alter table public.profiles
  add column if not exists phone text check (phone is null or char_length(phone) <= 30),
  add column if not exists list_published boolean not null default false;

-- The last 10 digits, so "(555) 123-4567", "+1 555 123 4567" and "5551234567" all match
create or replace function public.phone_key(p text)
returns text language sql immutable set search_path = public as $$
  select case when length(regexp_replace(coalesce(p, ''), '\D', '', 'g')) >= 7
    then right(regexp_replace(p, '\D', '', 'g'), 10) end
$$;

create index if not exists profiles_phone_key_idx on public.profiles (public.phone_key(phone)) where list_published;
create index if not exists recipients_phone_key_idx on public.recipients (public.phone_key(phone));

-- The published lists of whoever has this person's number (you must plan this person).
-- Never includes your own list.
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
        select json_agg(json_build_object('id', w.id, 'title', w.title, 'url', w.url, 'notes', w.notes, 'price', w.price) order by w.created_at)
        from my_wishes w where w.owner_id = p.id
      ), '[]'::json)
    ))
    from profiles p
    where p.list_published and public.phone_key(p.phone) = v_key and p.id <> auth.uid()
  ), '[]'::json);
end $$;

-- Who has your number in their people (and so sees your list while it is published)
create or replace function public.who_has_my_number()
returns json language plpgsql stable security definer set search_path = public as $$
declare v_key text;
begin
  if auth.uid() is null then return '[]'::json; end if;
  select public.phone_key(phone) into v_key from profiles where id = auth.uid();
  if v_key is null then return '[]'::json; end if;
  return coalesce((
    select json_agg(distinct coalesce(p.display_name, 'Someone'))
    from recipients r
    join recipient_members m on m.recipient_id = r.id
    join profiles p on p.id = m.user_id
    where public.phone_key(r.phone) = v_key and m.user_id <> auth.uid()
  ), '[]'::json);
end $$;

revoke all on function public.published_lists_for(uuid) from public, anon;
revoke all on function public.who_has_my_number() from public, anon;
grant execute on function public.published_lists_for(uuid) to authenticated;
grant execute on function public.who_has_my_number() to authenticated;
