-- Lists that show up in your Santa Helper, and passing them on.
--
-- When someone sends you their list (the /w/ link from "Send my list"), you can tap
-- "Add to my Santa Helper". Their list then shows on one of your people and stays up to
-- date as they add things, the same way a list published to their phone number does.
--
-- You can pass a list on: on a person's page, "Send <name>'s list" makes a forward link
-- (list_forwards). It carries everything that person's list shows for you: lists they sent
-- you or published, and what they added themselves through the wish-list text. Whoever
-- opens it and adds it gets the same live lists.

-- One row per list shown on one of your people. Either a user's own list (owner_id) or
-- what a person someone else plans added to their wish list themselves (source_id).
create table public.list_follows (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.recipients (id) on delete cascade,
  owner_id uuid references auth.users (id) on delete cascade,
  source_id uuid references public.recipients (id) on delete cascade,
  added_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint follow_one_list check ((owner_id is null) <> (source_id is null)),
  constraint follow_not_self check (source_id is distinct from recipient_id)
);
create unique index list_follows_owner on public.list_follows (recipient_id, owner_id) where owner_id is not null;
create unique index list_follows_source on public.list_follows (recipient_id, source_id) where source_id is not null;
create index list_follows_owner_idx on public.list_follows (owner_id) where owner_id is not null;

alter table public.list_follows enable row level security;
-- People who plan the person see and remove it; the list's owner sees who has it and can remove them.
-- New rows only come through follow_list().
create policy "read follows" on public.list_follows for select to authenticated
  using (public.is_recipient_member(recipient_id) or owner_id = auth.uid());
create policy "remove follows" on public.list_follows for delete to authenticated
  using (public.is_recipient_member(recipient_id) or owner_id = auth.uid());

-- A link to pass on one of your people's lists. One per person per sender.
create table public.list_forwards (
  token text primary key default encode(extensions.gen_random_bytes(12), 'hex'),
  recipient_id uuid not null references public.recipients (id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (recipient_id, created_by)
);
alter table public.list_forwards enable row level security;
create policy "members forward lists" on public.list_forwards for all to authenticated
  using (created_by = auth.uid() and public.is_recipient_member(recipient_id))
  with check (created_by = auth.uid() and public.is_recipient_member(recipient_id));

-- What someone added to their own wish list (through the texted link), still up for grabs.
-- Bought, given, and "don't need it anymore" items are left out, so nothing spoils a surprise.
create or replace function public.self_added_items(p_recipient uuid)
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object(
    'id', g.id, 'title', g.title, 'url', g.url, 'notes', g.notes, 'price', g.price,
    'quantity', case when g.want_many then coalesce(g.want_count, 1) else 1 end
  ) order by g.created_at), '[]'::json)
  from gifts g
  where g.recipient_id = p_recipient and g.added_by_recipient and g.status = 'idea'
    and g.parent_id is null and g.wish_answer is distinct from 'no'
$$;

-- Every list that shows on a person: lists published to their number, lists sent to you,
-- and lists passed on to you. p_with_self also includes what they added themselves
-- (your own page shows that already; a forward link needs it).
-- Not callable directly: published_lists_for and my_list_for_token check access first.
create or replace function public.lists_for_recipient(p_recipient uuid, p_with_self boolean)
returns json language plpgsql stable security definer set search_path = public as $$
declare v_key text;
begin
  select public.phone_key(phone) into v_key from recipients where id = p_recipient;
  return coalesce((
    select json_agg(l.j order by l.ord, l.name)
    from (
      -- their own lists: published to their number, or sent / passed on to you
      select 1 as ord, o.name, json_build_object(
        'key', 'u:' || o.id,
        'name', o.name,
        'via', o.via,
        'items', coalesce((
          select json_agg(json_build_object('id', w.id, 'title', w.title, 'url', w.url, 'notes', w.notes, 'price', w.price, 'quantity', w.quantity) order by w.created_at)
          from my_wishes w where w.owner_id = o.id
        ), '[]'::json)
      ) as j
      from (
        select p.id, coalesce(p.display_name, 'Someone') as name,
          case when bool_or(x.via = 'link') then 'link' else 'phone' end as via
        from (
          select p2.id, 'phone' as via from profiles p2
          where v_key is not null and p2.list_published and public.phone_key(p2.phone) = v_key
          union all
          select f.owner_id, 'link' from list_follows f where f.recipient_id = p_recipient and f.owner_id is not null
        ) x
        join profiles p on p.id = x.id
        where p.id is distinct from auth.uid()
        group by p.id, p.display_name
      ) o
      union all
      -- what they (or someone someone else plans) added themselves
      select 2, r.name, json_build_object(
        'key', 's:' || r.id,
        'name', r.name,
        'via', case when r.id = p_recipient then 'self' else 'forward' end,
        'items', public.self_added_items(r.id)
      )
      from recipients r
      where r.id in (
        select f.source_id from list_follows f where f.recipient_id = p_recipient and f.source_id is not null
        union select p_recipient where p_with_self
      )
    ) l
  ), '[]'::json);
end $$;

-- Same as before (you must plan this person), now with lists sent or passed on to you
create or replace function public.published_lists_for(p_recipient uuid)
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.is_recipient_member(p_recipient) then return '[]'::json; end if;
  return public.lists_for_recipient(p_recipient, false);
end $$;

-- A /w/ link: someone's own list, or one passed on (no sign-in needed to look).
-- A passed-on list is one list without repeats, and without what the sender already bought.
create or replace function public.my_list_for_token(p_token text)
returns json language plpgsql stable security definer set search_path = public as $$
declare v_owner uuid; v_rid uuid; v_by uuid; v_lists json;
begin
  select owner_id into v_owner from my_wish_shares where token = p_token;
  if v_owner is not null then
    return (
      select json_build_object(
        'kind', 'own',
        'name', coalesce(p.display_name, 'Your friend'),
        'mine', v_owner = auth.uid(),
        'items', coalesce((
          select json_agg(json_build_object('id', w.id, 'title', w.title, 'url', w.url, 'notes', w.notes, 'price', w.price, 'quantity', w.quantity) order by w.created_at)
          from my_wishes w where w.owner_id = v_owner
        ), '[]'::json)
      )
      from (select 1) one left join profiles p on p.id = v_owner
    );
  end if;

  select recipient_id, created_by into v_rid, v_by from list_forwards where token = p_token;
  if v_rid is null then return null; end if;
  v_lists := public.lists_for_recipient(v_rid, true);
  return json_build_object(
    'kind', 'forward',
    'name', (select name from recipients where id = v_rid),
    'from', (select coalesce(display_name, 'Someone') from profiles where id = v_by),
    'mine', public.is_recipient_member(v_rid),
    -- one list, without repeats (things copied from their own list into what they added)
    'items', coalesce((
      select json_agg(i.item order by i.n)
      from (
        select distinct on (lower(btrim(a.item ->> 'title'))) a.item, a.n
        from (
          select e.item, l.ln * 1000 + e.k as n
          from json_array_elements(v_lists) with ordinality l(list, ln),
               json_array_elements(l.list -> 'items') with ordinality e(item, k)
        ) a
        -- leave out what whoever passed it on already bought for them
        where lower(btrim(a.item ->> 'title')) not in (
          select lower(btrim(g.title)) from gifts g where g.recipient_id = v_rid and g.status <> 'idea'
        )
        order by lower(btrim(a.item ->> 'title')), a.n
      ) i
    ), '[]'::json)
  );
end $$;

-- "Add to my Santa Helper": show the list from this link on one of your people, from now on.
-- Make the person first (or pick one you plan). For a forward link you get every list it carries.
create or replace function public.follow_list(p_token text, p_recipient uuid)
returns void language plpgsql volatile security definer set search_path = public as $$
declare v_owner uuid; v_src uuid; v_phone text;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if not public.is_recipient_member(p_recipient) then raise exception 'Pick one of your people'; end if;

  select owner_id into v_owner from my_wish_shares where token = p_token;
  if v_owner is not null then
    if v_owner = auth.uid() then raise exception 'That’s your own list'; end if;
    insert into list_follows (recipient_id, owner_id) values (p_recipient, v_owner) on conflict do nothing;
    -- their number, so you can text them and their published list matches too
    select phone into v_phone from profiles where id = v_owner;
    update recipients set phone = v_phone where id = p_recipient and phone is null and v_phone is not null;
    return;
  end if;

  select recipient_id into v_src from list_forwards where token = p_token;
  if v_src is null then raise exception 'This link has expired'; end if;
  if v_src = p_recipient then return; end if;
  -- what they added themselves
  insert into list_follows (recipient_id, source_id) values (p_recipient, v_src) on conflict do nothing;
  -- and every list that shows on them for whoever passed it on
  insert into list_follows (recipient_id, owner_id)
  select p_recipient, substr(x ->> 'key', 3)::uuid
  from json_array_elements(public.lists_for_recipient(v_src, false)) x
  where x ->> 'key' like 'u:%'
  on conflict do nothing;
  insert into list_follows (recipient_id, source_id)
  select p_recipient, f.source_id from list_follows f
  where f.recipient_id = v_src and f.source_id is not null and f.source_id <> p_recipient
  on conflict do nothing;
end $$;

-- Who has your list in their Santa Helper because you sent it (or someone passed it on)
create or replace function public.who_has_my_list()
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('id', f.id, 'name', coalesce(p.display_name, 'Someone')) order by f.created_at), '[]'::json)
  from list_follows f
  left join profiles p on p.id = f.added_by
  where auth.uid() is not null and f.owner_id = auth.uid()
$$;

revoke all on function public.self_added_items(uuid) from public, anon, authenticated;
revoke all on function public.lists_for_recipient(uuid, boolean) from public, anon, authenticated;
revoke all on function public.follow_list(text, uuid) from public, anon;
revoke all on function public.who_has_my_list() from public, anon;
grant execute on function public.follow_list(text, uuid) to authenticated;
grant execute on function public.who_has_my_list() to authenticated;
-- my_list_for_token keeps its grant to anon and authenticated
