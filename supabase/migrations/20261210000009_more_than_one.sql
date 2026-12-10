-- Gifts where more than one is welcome (bath bombs, books), versus single items (a hair dryer)
-- that are done once someone buys one.
--
-- A "more than one" gift stays on the list as an idea. Each time someone buys some, a separate
-- bought gift is made for them (parent_id points back at the idea), so each purchase has its own
-- delivery / wrapping / under-the-tree progress and shows who bought it.
alter table public.gifts
  add column if not exists want_many boolean not null default false,
  -- how many are wanted in all; null means any number
  add column if not exists want_count int check (want_count is null or want_count between 1 and 99),
  add column if not exists parent_id uuid references public.gifts (id) on delete set null,
  -- how many this bought gift covers
  add column if not exists quantity int not null default 1 check (quantity between 1 and 99);

create index if not exists gifts_parent_idx on public.gifts (parent_id);
