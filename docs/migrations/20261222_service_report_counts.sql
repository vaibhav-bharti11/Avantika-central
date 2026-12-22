-- Per-type service report counts for the owner dashboard.
--
-- The manager app is a static single-page app: it reads its own Supabase project straight from the
-- browser with the signed-in manager's session, so it has no endpoint the dashboard could call, and
-- its row level security gives an anonymous key zero rows rather than a filtered subset. This
-- function is the smallest surface that gives the dashboard the per-type split without putting a
-- service-role key, which can read and write that whole database, on the dashboard host.
--
-- What it returns, and nothing else: one row per report type, with how many reports were scheduled,
-- how many are due (their own deadline has passed) and how many were submitted, for one outlet on one
-- date. Due is what lets the dashboard and its alerts use one deadline rule, the report's own, instead
-- of guessing from the clock. No manager names, no phone numbers, no evidence paths, no report bodies,
-- no free text from a report.
--
-- Applied to the manager project (lizlrsajwjycdnzwouds) on 2026-12-22 from the SQL editor.
-- The dashboard calls it over REST:  POST /rest/v1/rpc/service_report_counts
--   {"p_restaurant": "kampai", "p_date": "2026-12-21"}
--
-- Keep it this narrow. If the card ever needs more than counts, it needs a different function and a
-- fresh decision, not a wider return type on this one.

begin;

-- The return type gained `due` after the first version, and Postgres will not replace a function's
-- signature in place. Dropping and recreating inside one transaction means no request sees it missing.
drop function if exists public.service_report_counts(text, date);

create or replace function public.service_report_counts(p_restaurant text, p_date date)
returns table (report_type text, scheduled integer, due integer, submitted integer)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with kinds(report_type) as (
    values ('opening'), ('closing'), ('briefing'), ('incident')
  )
  select k.report_type,
         coalesce(count(o.id), 0)::integer                                        as scheduled,
         coalesce(sum(case when o.deadline <= now() then 1 else 0 end), 0)::integer as due,
         coalesce(count(o.submitted_at), 0)::integer                              as submitted
  from kinds k
  left join public.occurrences o
    on o.restaurant_id  = p_restaurant
   and o.business_date  = p_date
   and o.type::text     = k.report_type
   and o.enabled
  group by k.report_type
  order by array_position(array['opening', 'closing', 'briefing', 'incident'], k.report_type);
$$;

comment on function public.service_report_counts(text, date) is
  'Per-type scheduled, due and submitted service report counts for one outlet and one date. Counts only; granted to anon.';

revoke all on function public.service_report_counts(text, date) from public;
grant execute on function public.service_report_counts(text, date) to anon, authenticated;

commit;
