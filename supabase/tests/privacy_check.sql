-- Privacy check for Santa Helper. Safe to run any time: it makes two throwaway
-- users and some data, checks who can see what, then UNDOES EVERYTHING.
-- It always ends with an error message that starts "RESULTS:". That is expected.
do $$
declare
  mom uuid := gen_random_uuid();
  dad uuid := gen_random_uuid();
  kid uuid; dadlist uuid; tok text; inv text; n int; r text := ''; j json; ok boolean := true;
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at)
  values ('00000000-0000-0000-0000-000000000000', mom, 'authenticated', 'authenticated', 'check-mom@santahelper.test', '{"display_name":"Mom"}', now(), now()),
         ('00000000-0000-0000-0000-000000000000', dad, 'authenticated', 'authenticated', 'check-dad@santahelper.test', '{"display_name":"Dad"}', now(), now());

  -- Mom: a list for the kid, and a private list for Dad
  perform set_config('request.jwt.claims', json_build_object('sub', mom, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into recipients (owner_id, name) values (mom, 'Emma') returning id into kid;
  insert into recipients (owner_id, name) values (mom, 'Dad') returning id into dadlist;
  insert into gifts (recipient_id, title, price) values (kid, 'LEGO set', 60);
  insert into gifts (recipient_id, title, price, status) values (dadlist, 'Slippers', 48, 'needs_delivery');
  insert into wish_links (recipient_id) values (kid) returning token into tok;
  insert into share_invites (recipient_id) values (kid) returning token into inv;
  insert into games (kind, name, price_limit, drawn_name) values ('secret_santa', 'Work', 25, 'Alex');

  -- Dad before and after accepting the invite for Emma
  perform set_config('request.jwt.claims', json_build_object('sub', dad, 'role', 'authenticated')::text, true);
  select count(*) into n from recipients; ok := ok and n = 0; r := r || 'Dad sees people before invite: ' || n || ' (want 0). ';
  perform accept_share(inv);
  select count(*) into n from recipients; ok := ok and n = 1; r := r || 'after: ' || n || ' (want 1). ';
  select count(*) into n from gifts; ok := ok and n = 1; r := r || 'Dad sees gifts: ' || n || ' (want 1). ';
  select count(*) into n from games; ok := ok and n = 0; r := r || 'Dad sees Mom''s games: ' || n || ' (want 0). ';
  update gifts set status = 'needs_wrapping' where recipient_id = kid;
  get diagnostics n = row_count; ok := ok and n = 1; r := r || 'Dad can update Emma gift: ' || n || ' (want 1). ';
  update gifts set title = 'peek' where recipient_id = dadlist;
  get diagnostics n = row_count; ok := ok and n = 0; r := r || 'Dad can touch his own surprise: ' || n || ' (want 0). ';
  delete from recipients where id = kid;
  get diagnostics n = row_count; ok := ok and n = 0; r := r || 'Dad can delete Mom''s person: ' || n || ' (want 0). ';
  begin perform accept_share(inv); ok := false; r := r || 'Invite reused: YES (bad). ';
  exception when others then r := r || 'Invite reused: no. '; end;

  -- Someone with only the texted link
  reset role;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  perform add_wish(tok, '', 'https://www.example.com/scarf', 'size M');
  perform add_wish(tok, 'Any mystery novel', '', '');
  j := wishlist_for_token(tok);
  n := json_array_length(j -> 'items'); ok := ok and n = 2; r := r || 'Link shows only their 2 items: ' || n || '. ';
  ok := ok and position('LEGO' in j::text) = 0 and position('status' in j::text) = 0;
  r := r || 'Link hides Mom''s gifts and statuses: ' || (position('LEGO' in j::text) = 0) || '. ';
  select count(*) into n from gifts; ok := ok and n = 0; r := r || 'Link visitor reads gifts table directly: ' || n || ' (want 0). ';
  begin perform accept_share(inv); ok := false; r := r || 'Join without sign-in: YES (bad). ';
  exception when others then r := r || 'Join without sign-in: no. '; end;

  reset role;
  raise exception 'RESULTS: %  ==> %', case when ok then 'ALL PASSED' else 'SOMETHING FAILED' end, r;
end $$;
