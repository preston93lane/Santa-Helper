-- Policies apply only to signed-in users. Anonymous visitors use the wish-list
-- functions instead, so they never hit a policy (which used to raise
-- "permission denied" instead of returning nothing).
alter policy "own profile" on public.profiles to authenticated;
alter policy "update own profile" on public.profiles to authenticated;
alter policy "co-planner profiles" on public.profiles to authenticated;
alter policy "members read recipients" on public.recipients to authenticated;
alter policy "create recipients" on public.recipients to authenticated;
alter policy "members update recipients" on public.recipients to authenticated;
alter policy "owner deletes recipients" on public.recipients to authenticated;
alter policy "members read members" on public.recipient_members to authenticated;
alter policy "leave a shared person" on public.recipient_members to authenticated;
alter policy "owner removes members" on public.recipient_members to authenticated;
alter policy "own games" on public.games to authenticated;
alter policy "own occasions" on public.occasions to authenticated;
alter policy "read gifts" on public.gifts to authenticated;
alter policy "add gifts" on public.gifts to authenticated;
alter policy "edit gifts" on public.gifts to authenticated;
alter policy "delete gifts" on public.gifts to authenticated;
alter policy "own budgets" on public.occasion_budgets to authenticated;
alter policy "own person budgets" on public.recipient_budgets to authenticated;
alter policy "members manage wish links" on public.wish_links to authenticated;
alter policy "members manage invites" on public.share_invites to authenticated;

-- Joining a shared person needs a signed-in user
revoke execute on function public.accept_share(text) from anon;

-- Remove the two test accounts made while building
delete from auth.users where email in ('test-mom@santahelper.test', 'test-dad@santahelper.test');
