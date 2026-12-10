-- Preston took down the family sign-up link (group text where relatives add themselves).
-- Remove its public functions and table so old links stop working. The people share link stays.
drop function if exists public.family_signup(text, jsonb);
drop function if exists public.family_signup_info(text);
drop table if exists public.family_signup_links;
