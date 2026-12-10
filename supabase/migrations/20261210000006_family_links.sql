-- Two links that make adding family easy for people who aren't technical:
--  1. A sign-up link you text to the family group chat. Each relative types their own
--     name, birthday and number (and their kids' or spouse's), and they land in your people.
--  2. A share link for your people list, so a relative can copy everyone you've added
--     (names, birthdays, anniversaries, numbers) into their own account in one tap.
-- Each person has one of each; resetting a link deletes the row so the next one is new.

create table public.family_signup_links (
  owner_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  token text not null unique default encode(extensions.gen_random_bytes(12), 'hex'),
  created_at timestamptz not null default now()
);

create table public.people_share_links (
  owner_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  token text not null unique default encode(extensions.gen_random_bytes(12), 'hex'),
  created_at timestamptz not null default now()
);

alter table public.family_signup_links enable row level security;
alter table public.people_share_links enable row level security;

create policy "own family signup link" on public.family_signup_links for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "own people share link" on public.people_share_links for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- Who sent the sign-up link (first name only is shown). No sign-in needed.
create or replace function public.family_signup_info(p_token text)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object('from', coalesce(p.display_name, 'Your family'))
  from family_signup_links l
  left join profiles p on p.id = l.owner_id
  where l.token = p_token
$$;

-- A relative adds themselves (and their household). Matches an existing person by name and
-- only fills in what's missing, so it never overwrites what the link's owner typed.
create or replace function public.family_signup(p_token text, p_people jsonb)
returns int language plpgsql volatile security definer set search_path = public as $$
declare
  v_owner uuid;
  v_count int;
  v_added int := 0;
  v_person jsonb;
  v_name text;
  v_phone text;
  v_bday date;
  v_ann date;
  v_existing uuid;
  v_colors text[] := array['#c5edab', '#ffc091', '#bdebff', '#e2f6d5', '#ffe08a', '#f5c6d0'];
begin
  select owner_id into v_owner from family_signup_links where token = p_token;
  if v_owner is null then raise exception 'This link is no longer active'; end if;
  if jsonb_typeof(p_people) <> 'array' or jsonb_array_length(p_people) = 0 then
    raise exception 'Add at least one name';
  end if;
  if jsonb_array_length(p_people) > 12 then raise exception 'That is too many people at once'; end if;
  select count(*) into v_count from recipients where owner_id = v_owner;

  for v_person in select * from jsonb_array_elements(p_people) loop
    v_name := left(trim(coalesce(v_person ->> 'name', '')), 80);
    continue when v_name = '';
    v_phone := nullif(left(regexp_replace(coalesce(v_person ->> 'phone', ''), '[^0-9+]', '', 'g'), 30), '');
    v_bday := case when (v_person ->> 'birthday') ~ '^\d{4}-\d{2}-\d{2}$' then (v_person ->> 'birthday')::date end;
    v_ann := case when (v_person ->> 'anniversary') ~ '^\d{4}-\d{2}-\d{2}$' then (v_person ->> 'anniversary')::date end;

    select id into v_existing from recipients
      where owner_id = v_owner and lower(trim(name)) = lower(v_name)
      order by created_at limit 1;

    if v_existing is not null then
      update recipients set
        phone = coalesce(phone, v_phone),
        birthday = coalesce(birthday, v_bday),
        anniversary = coalesce(anniversary, v_ann)
      where id = v_existing;
    else
      if v_count >= 500 then raise exception 'This list is full'; end if;
      insert into recipients (owner_id, name, phone, birthday, anniversary, color)
      values (v_owner, v_name, v_phone, v_bday, v_ann, v_colors[1 + (v_count % 6)]);
      v_count := v_count + 1;
    end if;
    v_added := v_added + 1;
  end loop;
  return v_added;
end $$;

-- Everyone on the sharer's people list (their own and ones they co-plan). Signed-in users only.
create or replace function public.people_for_token(p_token text)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'from', coalesce(p.display_name, 'Your family'),
    'people', coalesce((
      select json_agg(json_build_object('name', r.name, 'phone', r.phone, 'birthday', r.birthday, 'anniversary', r.anniversary) order by r.name)
      from recipients r
      join recipient_members m on m.recipient_id = r.id and m.user_id = l.owner_id
    ), '[]'::json)
  )
  from people_share_links l
  left join profiles p on p.id = l.owner_id
  where l.token = p_token and auth.uid() is not null
$$;

revoke all on function public.family_signup_info(text) from public;
revoke all on function public.family_signup(text, jsonb) from public;
revoke all on function public.people_for_token(text) from public;
grant execute on function public.family_signup_info(text) to anon, authenticated;
grant execute on function public.family_signup(text, jsonb) to anon, authenticated;
grant execute on function public.people_for_token(text) to authenticated;
