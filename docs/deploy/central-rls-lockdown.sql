-- Lock the central tables to the server. Run only after the dashboard's functions carry
-- CENTRAL_SUPABASE_SERVICE_KEY: before that they read with the publishable key and would break.
-- Readers after this: the collector and notifier edge functions (service role) and the dashboard's
-- Netlify functions (service key). No browser reads these tables. manager_dashboard, walk-in-leads and
-- geo-attendance publish into central through their own endpoints and never select from it.
do $$
declare p record;
begin
  for p in select policyname, tablename from pg_policies
           where schemaname = 'public'
             and tablename in ('central_daily_metrics', 'central_range_metrics')
  loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;

-- Verify as anon with the publishable key: both selects must return an empty set or 403,
-- and the dashboard tiles must still fill because the functions now read with the service key.
