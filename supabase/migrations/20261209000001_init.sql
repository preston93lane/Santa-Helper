-- Santa Helper: initial schema
-- People ("recipients") can be shared between users; each user's other lists stay private.

create type gift_status as enum ('idea', 'needs_delivery', 'needs_wrapping', 'under_tree', 'given');
create type game_kind as enum ('secret_santa', 'white_elephant');

-- One row per signed-in user
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  budget_enabled boolean not null default false,
  created_at timestamptz not null default now()
);

-- A person you buy gifts for
create table public.recipients (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  phone text,
  birthday date,
  anniversary date,
  color text,
  created_at timestamptz not null default now()
);

-- Who can see and edit a person's list (the owner plus anyone it was shared with)
create table public.recipient_members (
  recipient_id uuid not null references public.recipients (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'editor' check (role in ('owner', 'editor')),
  created_at timestamptz not null default now(),
  primary key (recipient_id, user_id)
);

-- Secret Santa / White Elephant
create table public.games (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind game_kind not null,
  name text not null check (char_length(name) between 1 and 80),
  event_date date,
  price_limit numeric(10, 2),
  drawn_name text,
  notes text,
  created_at timestamptz not null default now()
);

-- Custom occasions (holidays, parties); birthdays/anniversaries come from recipients, Christmas is built in
create table public.occasions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  occasion_date date not null,
  repeats_yearly boolean not null default true,
  created_at timestamptz not null default now()
);

-- Gifts and ideas. Belongs to a person or to a game.
create table public.gifts (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid references public.recipients (id) on delete cascade,
  game_id uuid references public.games (id) on delete cascade,
  occasion_label text not null default 'Christmas',
  occasion_date date,
  title text not null check (char_length(title) between 1 and 200),
  url text,
  notes text,
  price numeric(10, 2),
  status gift_status not null default 'idea',
  added_by_recipient boolean not null default false,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  purchased_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint gift_has_one_owner check ((recipient_id is null) <> (game_id is null))
);
create index gifts_recipient_idx on public.gifts (recipient_id);
create index gifts_game_idx on public.gifts (game_id);

-- Per-user budgets, keyed by occasion ("Christmas|2026-12-25")
create table public.occasion_budgets (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  occasion_key text not null,
  total numeric(10, 2) not null check (total >= 0),
  primary key (user_id, occasion_key)
);
create table public.recipient_budgets (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  recipient_id uuid not null references public.recipients (id) on delete cascade,
  occasion_key text not null,
  max_amount numeric(10, 2) not null check (max_amount >= 0),
  primary key (user_id, recipient_id, occasion_key)
);

-- Private links texted to a recipient so they can add to their own wish list
create table public.wish_links (
  token text primary key default encode(extensions.gen_random_bytes(12), 'hex'),
  recipient_id uuid not null references public.recipients (id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  revoked boolean not null default false,
  created_at timestamptz not null default now()
);

-- Invites to co-plan a person with someone else (mom + dad planning for the kids)
create table public.share_invites (
  token text primary key default encode(extensions.gen_random_bytes(12), 'hex'),
  recipient_id uuid not null references public.recipients (id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  accepted_by uuid references auth.users (id) on delete set null,
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------- helpers ----------
create or replace function public.is_recipient_member(rid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from recipient_members where recipient_id = rid and user_id = auth.uid());
$$;

create or replace function public.is_game_owner(gid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from games where id = gid and owner_id = auth.uid());
$$;

-- New user -> profile
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- New recipient -> creator becomes owner member
create or replace function public.handle_new_recipient()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into recipient_members (recipient_id, user_id, role) values (new.id, new.owner_id, 'owner');
  return new;
end $$;
create trigger on_recipient_created after insert on public.recipients
  for each row execute function public.handle_new_recipient();

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin new.updated_at = now(); return new; end $$;
create trigger gifts_touch before update on public.gifts
  for each row execute function public.touch_updated_at();

-- ---------- row level security ----------
alter table public.profiles enable row level security;
alter table public.recipients enable row level security;
alter table public.recipient_members enable row level security;
alter table public.games enable row level security;
alter table public.occasions enable row level security;
alter table public.gifts enable row level security;
alter table public.occasion_budgets enable row level security;
alter table public.recipient_budgets enable row level security;
alter table public.wish_links enable row level security;
alter table public.share_invites enable row level security;

create policy "own profile" on public.profiles for select using (id = auth.uid());
create policy "update own profile" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
-- co-planners can see each other's names
create policy "co-planner profiles" on public.profiles for select using (
  exists (select 1 from recipient_members a join recipient_members b on a.recipient_id = b.recipient_id
          where a.user_id = auth.uid() and b.user_id = profiles.id)
);

create policy "members read recipients" on public.recipients for select using (public.is_recipient_member(id) or owner_id = auth.uid());
create policy "create recipients" on public.recipients for insert with check (owner_id = auth.uid());
create policy "members update recipients" on public.recipients for update using (public.is_recipient_member(id));
create policy "owner deletes recipients" on public.recipients for delete using (owner_id = auth.uid());

create policy "members read members" on public.recipient_members for select using (public.is_recipient_member(recipient_id));
create policy "leave a shared person" on public.recipient_members for delete using (user_id = auth.uid() and role <> 'owner');
create policy "owner removes members" on public.recipient_members for delete using (
  exists (select 1 from recipients r where r.id = recipient_id and r.owner_id = auth.uid()) and role <> 'owner'
);

create policy "own games" on public.games for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "own occasions" on public.occasions for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "read gifts" on public.gifts for select using (
  (recipient_id is not null and public.is_recipient_member(recipient_id)) or (game_id is not null and public.is_game_owner(game_id))
);
create policy "add gifts" on public.gifts for insert with check (
  (recipient_id is not null and public.is_recipient_member(recipient_id)) or (game_id is not null and public.is_game_owner(game_id))
);
create policy "edit gifts" on public.gifts for update using (
  (recipient_id is not null and public.is_recipient_member(recipient_id)) or (game_id is not null and public.is_game_owner(game_id))
);
create policy "delete gifts" on public.gifts for delete using (
  (recipient_id is not null and public.is_recipient_member(recipient_id)) or (game_id is not null and public.is_game_owner(game_id))
);

create policy "own budgets" on public.occasion_budgets for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own person budgets" on public.recipient_budgets for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "members manage wish links" on public.wish_links for all
  using (public.is_recipient_member(recipient_id)) with check (public.is_recipient_member(recipient_id) and created_by = auth.uid());
create policy "members manage invites" on public.share_invites for all
  using (public.is_recipient_member(recipient_id)) with check (public.is_recipient_member(recipient_id) and created_by = auth.uid());

-- ---------- public wish-list functions (no sign-in) ----------
-- Returns the person's first name and only the items THEY added. Never statuses or what was bought.
create or replace function public.wishlist_for_token(p_token text)
returns json language plpgsql stable security definer set search_path = public as $$
declare v_rid uuid; v_name text; v_from text;
begin
  select w.recipient_id, r.name, coalesce(p.display_name, 'Someone')
    into v_rid, v_name, v_from
  from wish_links w
  join recipients r on r.id = w.recipient_id
  left join profiles p on p.id = w.created_by
  where w.token = p_token and not w.revoked;
  if v_rid is null then return null; end if;
  return json_build_object(
    'name', v_name,
    'from', v_from,
    'items', coalesce((
      select json_agg(json_build_object('id', g.id, 'title', g.title, 'url', g.url, 'notes', g.notes) order by g.created_at desc)
      from gifts g where g.recipient_id = v_rid and g.added_by_recipient
    ), '[]'::json)
  );
end $$;

create or replace function public.add_wish(p_token text, p_title text, p_url text, p_notes text)
returns uuid language plpgsql volatile security definer set search_path = public as $$
declare v_rid uuid; v_id uuid; v_count int;
begin
  select recipient_id into v_rid from wish_links where token = p_token and not revoked;
  if v_rid is null then raise exception 'This link is no longer active'; end if;
  if coalesce(trim(p_title), '') = '' and coalesce(trim(p_url), '') = '' then
    raise exception 'Add a link or a note';
  end if;
  select count(*) into v_count from gifts where recipient_id = v_rid and added_by_recipient;
  if v_count >= 100 then raise exception 'This list is full'; end if;
  insert into gifts (recipient_id, title, url, notes, status, added_by_recipient, created_by)
  values (
    v_rid,
    left(coalesce(nullif(trim(p_title), ''), regexp_replace(p_url, '^https?://(www\.)?([^/]+).*$', '\2')), 200),
    case when p_url ~* '^https?://' then left(p_url, 2000) else null end,
    left(nullif(trim(p_notes), ''), 1000),
    'idea', true, null
  ) returning id into v_id;
  return v_id;
end $$;

-- Recipient can take back something they added (only their own, only while it is still an idea)
create or replace function public.remove_wish(p_token text, p_gift uuid)
returns void language plpgsql volatile security definer set search_path = public as $$
declare v_rid uuid;
begin
  select recipient_id into v_rid from wish_links where token = p_token and not revoked;
  if v_rid is null then raise exception 'This link is no longer active'; end if;
  delete from gifts where id = p_gift and recipient_id = v_rid and added_by_recipient and status = 'idea';
end $$;

-- Accept a co-planning invite
create or replace function public.accept_share(p_token text)
returns uuid language plpgsql volatile security definer set search_path = public as $$
declare v_rid uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  select recipient_id into v_rid from share_invites where token = p_token and accepted_by is null;
  if v_rid is null then raise exception 'This invite was already used or does not exist'; end if;
  insert into recipient_members (recipient_id, user_id, role) values (v_rid, auth.uid(), 'editor')
    on conflict do nothing;
  update share_invites set accepted_by = auth.uid(), accepted_at = now() where token = p_token;
  return v_rid;
end $$;

revoke all on function public.wishlist_for_token(text) from public;
revoke all on function public.add_wish(text, text, text, text) from public;
revoke all on function public.remove_wish(text, uuid) from public;
revoke all on function public.accept_share(text) from public;
grant execute on function public.wishlist_for_token(text) to anon, authenticated;
grant execute on function public.add_wish(text, text, text, text) to anon, authenticated;
grant execute on function public.remove_wish(text, uuid) to anon, authenticated;
grant execute on function public.accept_share(text) to authenticated;
revoke execute on function public.is_recipient_member(uuid) from anon, public;
revoke execute on function public.is_game_owner(uuid) from anon, public;
grant execute on function public.is_recipient_member(uuid) to authenticated;
grant execute on function public.is_game_owner(uuid) to authenticated;
revoke execute on function public.handle_new_user() from anon, authenticated, public;
revoke execute on function public.handle_new_recipient() from anon, authenticated, public;
