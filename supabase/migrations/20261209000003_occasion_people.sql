-- Who is on each occasion's list, per user.
-- No row means the default: everyone is on Christmas, nobody is on a custom occasion.
-- Birthdays and anniversaries are always just that one person.
create table public.occasion_people (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  recipient_id uuid not null references public.recipients (id) on delete cascade,
  occasion_label text not null check (char_length(occasion_label) between 1 and 120),
  included boolean not null,
  primary key (user_id, recipient_id, occasion_label)
);

alter table public.occasion_people enable row level security;

create policy "own occasion lists" on public.occasion_people for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.is_recipient_member(recipient_id));
