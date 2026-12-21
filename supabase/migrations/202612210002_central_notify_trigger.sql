-- Service reports are filed by managers into this app's own database, so the notification is a
-- trigger here rather than a line in application code. It needs pg_net; without the two settings
-- below it does nothing and the six-hourly reconcile pass is the only path, which is why that pass
-- exists.
create extension if not exists pg_net;

create or replace function public.notify_central_snapshot()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  notify_url text := current_setting('app.central_notify_url', true);
  notify_token text := current_setting('app.central_notify_token', true);
  outlet text := case new.restaurant_id
    when 'kampai' then 'Kampai'
    when 'basque' then 'Basque'
    when 'embassy-elan' then 'Embassy Elan'
    when 'embassy-vasant' then 'Embassy Vasant Kunj'
    else null end;
begin
  if notify_url is null or notify_token is null or outlet is null then
    return new;
  end if;
  perform net.http_post(
    url := notify_url,
    headers := jsonb_build_object('content-type', 'application/json', 'authorization', 'Bearer ' || notify_token),
    body := jsonb_build_object(
      'system', 'manager-dashboard',
      'refresh', jsonb_build_array(jsonb_build_object('from', new.business_date, 'to', new.business_date))
    ),
    timeout_milliseconds := 3000
  );
  return new;
end$$;

drop trigger if exists reports_notify_central on public.reports;
create trigger reports_notify_central
  after insert on public.reports
  for each row execute function public.notify_central_snapshot();

-- The trigger never writes numbers itself: a filed report only tells the collector to pull that
-- business date from this app, so the day's counts are recomputed rather than guessed. Set both
-- settings to turn it on:
--   alter database postgres set app.central_notify_url = 'https://<ref>.supabase.co/functions/v1/central-notify';
--   alter database postgres set app.central_notify_token = '<NOTIFY_SECRET>';
