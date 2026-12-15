-- Check for lists that show up in Santa Helper and passing them on. Safe to run any time:
-- it makes throwaway users and data, checks who sees what, then UNDOES EVERYTHING.
-- It always ends with an error message that starts "RESULTS:". That is expected.
do $$
declare
  mom uuid := gen_random_uuid();
  me uuid := gen_random_uuid();
  aunt uuid := gen_random_uuid();
  mom_tok text; fwd text; wl text; my_mom uuid; my_secret uuid; aunt_mom uuid; bought uuid; mom_kid uuid;
  n int; r text := ''; j json; ok boolean := true;
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at)
  values ('00000000-0000-0000-0000-000000000000', mom, 'authenticated', 'authenticated', 'check-mom@santahelper.test', '{"display_name":"Mom"}', now(), now()),
         ('00000000-0000-0000-0000-000000000000', me, 'authenticated', 'authenticated', 'check-me@santahelper.test', '{"display_name":"Preston"}', now(), now()),
         ('00000000-0000-0000-0000-000000000000', aunt, 'authenticated', 'authenticated', 'check-aunt@santahelper.test', '{"display_name":"Aunt"}', now(), now());

  -- Mom keeps her own list, has a private person, and sends Preston her list link
  perform set_config('request.jwt.claims', json_build_object('sub', mom, 'role', 'authenticated')::text, true);
  set local role authenticated;
  update profiles set phone = '555 123 4567' where id = mom;
  insert into my_wishes (title, price) values ('Garden gloves', 20), ('Cookbook', 30);
  insert into my_wish_shares default values returning token into mom_tok;
  insert into recipients (owner_id, name) values (mom, 'Kid') returning id into mom_kid;
  insert into gifts (recipient_id, title) values (mom_kid, 'MOM SECRET for kid');
  begin perform follow_list(mom_tok, mom_kid); ok := false; r := r || 'Follow own list: YES (bad). ';
  exception when others then r := r || 'Follow own list: refused. '; end;

  -- Preston adds her list to his "Mom" person
  perform set_config('request.jwt.claims', json_build_object('sub', me, 'role', 'authenticated')::text, true);
  insert into recipients (owner_id, name) values (me, 'Mom') returning id into my_mom;
  insert into recipients (owner_id, name) values (me, 'Secret') returning id into my_secret;
  insert into gifts (recipient_id, title, status) values (my_mom, 'PRESTON SURPRISE', 'needs_wrapping');
  insert into wish_links (recipient_id) values (my_mom) returning token into wl;
  perform follow_list(mom_tok, my_mom);
  j := published_lists_for(my_mom);
  n := json_array_length(j -> 0 -> 'items'); ok := ok and n = 2 and j -> 0 ->> 'via' = 'link';
  r := r || 'Preston sees Mom''s list on Mom: ' || n || ' (want 2, via ' || (j -> 0 ->> 'via') || '). ';
  select phone into wl from recipients where id = my_mom; ok := ok and wl = '555 123 4567';
  r := r || 'Her number filled in: ' || (wl is not null) || '. ';
  select token into wl from wish_links where recipient_id = my_mom;

  -- Mom also adds to the wish-list link Preston texted her; one he already bought
  reset role;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  perform add_wish(wl, 'Warm socks', '', '');
  perform add_wish(wl, 'Cookbook', '', 'same as her list');
  perform add_wish(wl, 'Candle', '', '');
  reset role;
  update gifts set status = 'needs_wrapping' where title = 'Candle' and recipient_id = my_mom;
  -- Preston bought the gloves from her own list
  insert into gifts (recipient_id, title, status, added_by_recipient) values (my_mom, 'Garden gloves', 'needs_wrapping', true);

  -- Preston passes Mom's list on
  perform set_config('request.jwt.claims', json_build_object('sub', me, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into list_forwards (recipient_id) values (my_mom) returning token into fwd;
  begin insert into list_forwards (recipient_id) values (mom_kid); ok := false; r := r || 'Forward someone else''s person: YES (bad). ';
  exception when others then r := r || 'Forward someone else''s person: refused. '; end;

  -- Anyone with the forward link sees one list, no repeats, nothing bought, nothing private
  reset role;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  j := my_list_for_token(fwd);
  n := json_array_length(j -> 'items'); ok := ok and n = 2;
  r := r || 'Forward link items: ' || n || ' (want 2: cookbook, socks; gloves bought). ';
  ok := ok and position('Candle' in j::text) = 0 and position('SURPRISE' in j::text) = 0 and position('SECRET' in j::text) = 0 and position('gloves' in j::text) = 0;
  r := r || 'Hides bought and private gifts: ' || (position('Candle' in j::text) = 0 and position('SURPRISE' in j::text) = 0) || '. ';
  begin perform follow_list(fwd, my_mom); ok := false; r := r || 'Follow without sign-in: YES (bad). ';
  exception when others then r := r || 'Follow without sign-in: refused. '; end;
  select count(*) into n from list_follows; ok := ok and n = 0; r := r || 'Anon reads follows: ' || n || ' (want 0). ';

  -- Aunt signs up and adds it to her own "Mom"
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', aunt, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into recipients (owner_id, name) values (aunt, 'Sister') returning id into aunt_mom;
  begin perform follow_list(fwd, my_secret); ok := false; r := r || 'Follow into Preston''s person: YES (bad). ';
  exception when others then r := r || 'Follow into Preston''s person: refused. '; end;
  perform follow_list(fwd, aunt_mom);
  j := published_lists_for(aunt_mom);
  n := json_array_length(j); ok := ok and n = 2;
  r := r || 'Aunt gets lists: ' || n || ' (want 2: Mom''s own + what Mom added). ';
  ok := ok and position('Candle' in j::text) = 0 and position('SURPRISE' in j::text) = 0;
  select count(*) into n from recipients; ok := ok and n = 1; r := r || 'Aunt sees people: ' || n || ' (want 1). ';
  select count(*) into n from gifts; ok := ok and n = 0; r := r || 'Aunt reads gifts directly: ' || n || ' (want 0). ';
  j := published_lists_for(my_mom); ok := ok and json_array_length(j) = 0;
  r := r || 'Aunt reads Preston''s Mom: ' || json_array_length(j) || ' (want 0). ';

  -- Mom adds one more: it shows up for Aunt without anyone resending
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', mom, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into my_wishes (title) values ('Bird feeder');
  j := who_has_my_list(); n := json_array_length(j); ok := ok and n = 2;
  r := r || 'Mom sees who has her list: ' || n || ' (want 2). ';
  perform set_config('request.jwt.claims', json_build_object('sub', aunt, 'role', 'authenticated')::text, true);
  j := published_lists_for(aunt_mom);
  ok := ok and position('Bird feeder' in j::text) > 0; r := r || 'Stays up to date: ' || (position('Bird feeder' in j::text) > 0) || '. ';

  -- Mom takes it back from Aunt
  perform set_config('request.jwt.claims', json_build_object('sub', mom, 'role', 'authenticated')::text, true);
  delete from list_follows where owner_id = mom and added_by = aunt;
  get diagnostics n = row_count; ok := ok and n = 1; r := r || 'Mom removes Aunt: ' || n || ' (want 1). ';
  delete from list_follows where source_id is not null;
  get diagnostics n = row_count; ok := ok and n = 0; r := r || 'Mom deletes others'' follows: ' || n || ' (want 0). ';

  reset role;
  raise exception 'RESULTS: %  ==> %', case when ok then 'ALL PASSED' else 'SOMETHING FAILED' end, r;
end $$;
