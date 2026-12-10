-- Contact photos brought in with imported people. Stored as a small (96px) JPEG data URL,
-- shrunk on the phone before saving, so it loads with the list and needs no storage bucket.
alter table public.recipients
  add column if not exists photo text
  check (photo is null or (char_length(photo) <= 16000 and photo like 'data:image/jpeg;base64,%'));

-- Sharing your people list with family brings the photos along too
create or replace function public.people_for_token(p_token text)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'from', coalesce(p.display_name, 'Your family'),
    'people', coalesce((
      select json_agg(json_build_object('name', r.name, 'phone', r.phone, 'birthday', r.birthday, 'anniversary', r.anniversary, 'photo', r.photo) order by r.name)
      from recipients r
      join recipient_members m on m.recipient_id = r.id and m.user_id = l.owner_id
    ), '[]'::json)
  )
  from people_share_links l
  left join profiles p on p.id = l.owner_id
  where l.token = p_token and auth.uid() is not null
$$;
