-- One table for the numbers the group's apps publish to the owner dashboard.
-- Written only by the central collector; read only by the dashboard's server-side functions.
create table if not exists public.central_daily_metrics (
  system text not null,
  outlet text not null,
  date date not null,
  metrics jsonb not null,
  fetched_at timestamptz not null default now(),
  primary key (system, outlet, date)
);

create index if not exists central_daily_metrics_date_idx on public.central_daily_metrics (date desc);

alter table public.central_daily_metrics enable row level security;

comment on table public.central_daily_metrics is
  'Per app, outlet and business date: the central snapshot contract (docs/central-snapshot-contract.md). '
  'fetched_at is when that row was last refreshed from its app; a stale row keeps its last good numbers.';

-- Range totals that daily rows cannot reconstruct (distinct guests over a window).
create table if not exists public.central_range_metrics (
  system text not null,
  outlet text not null,
  from_date date not null,
  to_date date not null,
  metrics jsonb not null,
  fetched_at timestamptz not null default now(),
  primary key (system, outlet, from_date, to_date)
);

alter table public.central_range_metrics enable row level security;
