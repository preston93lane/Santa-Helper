-- Run once in the SQL editor before turning on the Supabase GitHub integration.
-- Migrations 1-3 were pasted in by hand, so Supabase has no record of them and the
-- integration would try to run them again (and fail). This marks them as done.
create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (
  version text primary key,
  statements text[],
  name text
);
insert into supabase_migrations.schema_migrations (version, name) values
  ('20261209000001', 'init'),
  ('20261209000002', 'policies_for_signed_in'),
  ('20261209000003', 'occasion_people')
on conflict (version) do nothing;
select version, name from supabase_migrations.schema_migrations order by version;
