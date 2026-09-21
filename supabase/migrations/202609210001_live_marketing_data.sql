create table if not exists public.marketing_metrics (
  company_id text primary key check (company_id in ('basque', 'kampai', 'embassyR', 'embassyC')),
  instagram_username text not null,
  instagram_followers bigint not null check (instagram_followers >= 0),
  instagram_following bigint not null check (instagram_following >= 0),
  instagram_posts bigint not null check (instagram_posts >= 0),
  instagram_profile_picture_url text not null,
  instagram_biography text not null,
  google_title text not null,
  google_rating numeric(2, 1) not null check (google_rating between 0 and 5),
  google_review_count bigint not null check (google_review_count >= 0),
  google_maps_url text not null,
  refreshed_at timestamptz not null
);

alter table public.marketing_metrics enable row level security;

comment on table public.marketing_metrics is
  'Latest validated public Instagram and Google listing metrics for Avantika brands.';
