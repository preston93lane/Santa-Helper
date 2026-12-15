-- Pin the occasion the app opens to. Stores the occasion's name (e.g. "Christmas" or a game's name),
-- not its date, so a pinned Christmas or birthday carries over to next year. Null = the next one coming up.
alter table public.profiles
  add column if not exists pinned_occasion text check (pinned_occasion is null or char_length(pinned_occasion) <= 120);
