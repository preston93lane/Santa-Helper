-- Everything the signed-in pages show, in one round trip instead of ten.
-- security invoker: it runs as the signed-in user, so row security still decides what comes back,
-- exactly like the ten separate queries it replaces.
create or replace function public.app_data()
returns json
language sql
stable
security invoker
set search_path = public
as $$
  select json_build_object(
    'profiles', (select coalesce(json_agg(json_build_object(
        'id', p.id, 'display_name', p.display_name, 'budget_enabled', p.budget_enabled, 'pinned_occasion', p.pinned_occasion)), '[]'::json)
      from profiles p),
    'recipients', (select coalesce(json_agg(r order by r.created_at), '[]'::json) from recipients r),
    'members', (select coalesce(json_agg(json_build_object('recipient_id', m.recipient_id, 'user_id', m.user_id, 'role', m.role)), '[]'::json)
      from recipient_members m),
    'gifts', (select coalesce(json_agg(g order by g.created_at), '[]'::json) from gifts g),
    'games', (select coalesce(json_agg(g order by g.event_date nulls last), '[]'::json) from games g),
    'custom', (select coalesce(json_agg(json_build_object('id', o.id, 'name', o.name, 'occasion_date', o.occasion_date, 'repeats_yearly', o.repeats_yearly)), '[]'::json)
      from occasions o),
    'occasion_budgets', (select coalesce(json_agg(json_build_object('occasion_key', b.occasion_key, 'total', b.total)), '[]'::json)
      from occasion_budgets b),
    'recipient_budgets', (select coalesce(json_agg(json_build_object('recipient_id', b.recipient_id, 'occasion_key', b.occasion_key, 'max_amount', b.max_amount)), '[]'::json)
      from recipient_budgets b),
    'occasion_people', (select coalesce(json_agg(json_build_object('recipient_id', x.recipient_id, 'occasion_label', x.occasion_label, 'included', x.included)), '[]'::json)
      from occasion_people x),
    'shopping_done', (select coalesce(json_agg(json_build_object('recipient_id', d.recipient_id, 'occasion_key', d.occasion_key, 'done_by', d.done_by, 'done_at', d.done_at)), '[]'::json)
      from shopping_done d)
  );
$$;

revoke execute on function public.app_data() from anon, public;
grant execute on function public.app_data() to authenticated;
