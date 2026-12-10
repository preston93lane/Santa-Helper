-- Your own wish list: things you want, that you can share with anyone or use to fill in
-- someone's wish-list link in one tap.

create table public.my_wishes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  url text check (url is null or char_length(url) <= 2000),
  notes text check (notes is null or char_length(notes) <= 1000),
  price numeric(10, 2) check (price is null or price >= 0),
  created_at timestamptz not null default now()
);
create index my_wishes_owner on public.my_wishes (owner_id, created_at);

-- One share link per person; reset it by deleting the row
create table public.my_wish_shares (
  owner_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  token text not null unique default encode(extensions.gen_random_bytes(12), 'hex'),
  created_at timestamptz not null default now()
);

alter table public.my_wishes enable row level security;
alter table public.my_wish_shares enable row level security;

create policy "own wishes" on public.my_wishes for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "own wish share" on public.my_wish_shares for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- Read-only view of someone's list from their share link (no sign-in needed)
create or replace function public.my_list_for_token(p_token text)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'name', coalesce(p.display_name, 'Your friend'),
    'items', coalesce((
      select json_agg(json_build_object('id', w.id, 'title', w.title, 'url', w.url, 'notes', w.notes, 'price', w.price) order by w.created_at)
      from my_wishes w where w.owner_id = s.owner_id
    ), '[]'::json)
  )
  from my_wish_shares s
  left join profiles p on p.id = s.owner_id
  where s.token = p_token
$$;

revoke all on function public.my_list_for_token(text) from public;
grant execute on function public.my_list_for_token(text) to anon, authenticated;
