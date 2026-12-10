-- Sign-in handoff for the iPhone home-screen app.
-- The app asks for the email, but iOS opens the link in Safari, which can't finish a PKCE
-- sign-in (the code verifier lives in the app). Safari drops the one-time auth code here under
-- a random id that only the app and the email link know; the app picks it up and finishes the
-- sign-in itself. The code is useless without the app's verifier, and rows last 10 minutes.

create table public.sign_in_handoffs (
  id text primary key check (char_length(id) between 20 and 100),
  code text not null check (char_length(code) <= 200),
  created_at timestamptz not null default now()
);
alter table public.sign_in_handoffs enable row level security;
-- no policies: only the two functions below can touch it

create or replace function public.put_sign_in_handoff(p_id text, p_code text)
returns void language plpgsql volatile security definer set search_path = public as $$
begin
  delete from sign_in_handoffs where created_at < now() - interval '10 minutes';
  insert into sign_in_handoffs (id, code) values (p_id, p_code)
  on conflict (id) do update set code = excluded.code, created_at = now();
end $$;

create or replace function public.take_sign_in_handoff(p_id text)
returns text language plpgsql volatile security definer set search_path = public as $$
declare v_code text;
begin
  delete from sign_in_handoffs
  where id = p_id and created_at > now() - interval '10 minutes'
  returning code into v_code;
  return v_code;
end $$;

revoke all on function public.put_sign_in_handoff(text, text) from public;
revoke all on function public.take_sign_in_handoff(text) from public;
grant execute on function public.put_sign_in_handoff(text, text) to anon, authenticated;
grant execute on function public.take_sign_in_handoff(text) to anon, authenticated;
