-- Collection cadence. Run once in the central project's SQL editor after both secrets exist.
-- Replace the URL and the secrets with the deployed function's own values.
--
-- 1. Reconcile pass every six hours: catches anything whose notification was missed.
select cron.schedule(
  'central-reconcile-6h',
  '17 */6 * * *',
  $$
  select net.http_post(
    url := 'https://<central-project-ref>.supabase.co/functions/v1/central-collect?days=1,7,30',
    headers := jsonb_build_object('content-type', 'application/json', 'x-collect-secret', '<COLLECT_SECRET>'),
    body := '{}'::jsonb
  );
  $$
);
