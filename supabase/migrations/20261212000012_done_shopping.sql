-- Done shopping for a person, and asking about a wish list again.

-- "Done shopping for Emma for Christmas". Shared by everyone who plans that person,
-- so both parents see it. Leftover ideas move to the person's running idea list.
create table public.shopping_done (
  recipient_id uuid not null references public.recipients (id) on delete cascade,
  occasion_key text not null check (char_length(occasion_key) between 1 and 160),
  done_by uuid default auth.uid() references auth.users (id) on delete set null,
  done_at timestamptz not null default now(),
  primary key (recipient_id, occasion_key)
);
alter table public.shopping_done enable row level security;
create policy "members mark done" on public.shopping_done for all to authenticated
  using (public.is_recipient_member(recipient_id))
  with check (public.is_recipient_member(recipient_id));

-- Which occasion a leftover idea came from, once it moved to the running list
alter table public.gifts add column carried_from text check (char_length(carried_from) <= 120);

-- When you last sent the wish-list link. Things they added before that get a
-- "still want this?" question on the page they open.
alter table public.wish_links add column requested_at timestamptz;
-- Their answer: 'still' (still want it) or 'no' (don't need it anymore)
alter table public.gifts add column wish_answer text check (wish_answer in ('still', 'no'));
alter table public.gifts add column wish_answered_at timestamptz;

-- Same as before, plus: whether to ask about each item, and their answer.
-- Hidden: things they said they don't need, and gifts already given or whose day has passed
-- (bought gifts for a day still coming stay, so nothing gives the surprise away).
create or replace function public.wishlist_for_token(p_token text)
returns json language plpgsql stable security definer set search_path = public as $$
declare v_rid uuid; v_name text; v_from text; v_req timestamptz;
begin
  select w.recipient_id, r.name, coalesce(p.display_name, 'Someone'), w.requested_at
    into v_rid, v_name, v_from, v_req
  from wish_links w
  join recipients r on r.id = w.recipient_id
  left join profiles p on p.id = w.created_by
  where w.token = p_token and not w.revoked;
  if v_rid is null then return null; end if;
  return json_build_object(
    'name', v_name,
    'from', v_from,
    'items', coalesce((
      select json_agg(json_build_object(
        'id', g.id, 'title', g.title, 'url', g.url, 'notes', g.notes,
        'ask', v_req is not null and g.created_at < v_req and (g.wish_answered_at is null or g.wish_answered_at < v_req),
        'answer', g.wish_answer
      ) order by g.created_at desc)
      from gifts g
      where g.recipient_id = v_rid and g.added_by_recipient
        and g.wish_answer is distinct from 'no'
        and g.status <> 'given'
        and (g.status = 'idea' or g.occasion_date is null or g.occasion_date >= (now() at time zone 'America/Los_Angeles')::date)
    ), '[]'::json)
  );
end $$;

-- "Still want it" / "Don't need it" (p_answer null takes the answer back)
create or replace function public.answer_wish(p_token text, p_gift uuid, p_answer text)
returns void language plpgsql volatile security definer set search_path = public as $$
declare v_rid uuid;
begin
  select recipient_id into v_rid from wish_links where token = p_token and not revoked;
  if v_rid is null then raise exception 'This link is no longer active'; end if;
  if p_answer is not null and p_answer not in ('still', 'no') then raise exception 'Unknown answer'; end if;
  update gifts set wish_answer = p_answer, wish_answered_at = case when p_answer is null then null else now() end
  where id = p_gift and recipient_id = v_rid and added_by_recipient;
end $$;

revoke all on function public.answer_wish(text, uuid, text) from public;
grant execute on function public.answer_wish(text, uuid, text) to anon, authenticated;
