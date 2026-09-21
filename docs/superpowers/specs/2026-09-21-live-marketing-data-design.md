# Live Marketing Data Design

**Date:** 2026-09-21  
**Status:** Approved for specification review

## Goal

Replace the dashboard's mock headline social and reputation figures with a daily, secure snapshot of public Instagram profile data and Google Maps ratings for Basque, Kampai, Embassy Restaurant, and Embassy Catering.

## Scope

The first live release includes only fields available without Facebook credentials:

- Instagram username, follower count, following count, post count, profile picture, and biography.
- Google rating, review count, listing URL, and listing title.
- The time of the last successful refresh and a freshness state.

Private Instagram Insights fields such as reach, impressions, story views, profile visits, saves, shares, and follower demographics remain unavailable without Meta authorization. Existing mock values for those fields must be visibly labelled as demo data and must never be presented as live.

## Source Mapping

| Company | Instagram handle |
| --- | --- |
| Basque | `experiencebasque` |
| Kampai | `experiencekampai` |
| Embassy Restaurant | `theembassyindia` |
| Embassy Catering | `the_embassycatering` |

Google Maps records will be resolved once to stable place URLs or place IDs before the scheduled job is enabled. The resolver must reject ambiguous matches rather than silently attach the wrong business.

## Architecture

```text
Apify Instagram Profile Scraper ─┐
                                 ├─> Supabase Edge Function ─> marketing_metrics table
Apify Google Maps Scraper ───────┘                                │
                                                                  └─> React dashboard
```

One Supabase Edge Function runs every day at 06:00 Asia/Kolkata. It calls the two Apify actors with fixed, minimal inputs, validates the returned businesses, and upserts one latest snapshot per company. The React app reads only cached rows from Supabase; it never calls Apify and never receives an Apify token.

The implementation uses the existing Supabase project and native `fetch`. It adds no frontend dependency.

## Data Model

Create a `marketing_metrics` table with one row per company:

| Column | Type | Purpose |
| --- | --- | --- |
| `company_id` | text primary key | `basque`, `kampai`, `embassyR`, or `embassyC` |
| `instagram_username` | text | Verified public handle |
| `instagram_followers` | bigint | Current follower count |
| `instagram_following` | bigint | Current following count |
| `instagram_posts` | bigint | Current post count |
| `instagram_profile_picture_url` | text | Public profile image |
| `instagram_biography` | text | Public biography |
| `google_title` | text | Google listing title |
| `google_rating` | numeric | Current average rating |
| `google_review_count` | bigint | Current review count |
| `google_maps_url` | text | Verified listing URL |
| `refreshed_at` | timestamptz | Last successful refresh |

Row-level security permits anonymous reads and denies anonymous writes. Only the Edge Function's service role can upsert rows.

## Sync Function

The Edge Function receives an internal scheduled request and:

1. Runs the Instagram scraper for the four verified handles.
2. Runs the Google Maps scraper for the four verified place identifiers.
3. Maps external results to the four internal company IDs.
4. Validates required fields and business identity.
5. Upserts all valid company snapshots in one database operation.
6. Returns a compact run summary without secrets or raw third-party payloads.

The Apify token is stored only as a Supabase project secret. The function sets conservative per-run limits and does not request reviews, images, contact enrichment, or other paid add-ons.

## Dashboard Behavior

Add a small live-data summary to each company workspace showing:

- Instagram followers and posts.
- Google rating and review count.
- Last successful refresh.
- A `Live public data` label.

The existing Instagram link uses the verified handle. If live data cannot be loaded, the summary shows `Live data unavailable` and the rest of the dashboard remains usable. Cached data older than 36 hours is marked `Stale`.

The private/mock analytics sections retain their current layout but receive a clear `Demo data — Meta access required` label. The live follower figure must take precedence anywhere the current follower count is shown.

## Failure Handling

- A failed actor run must not erase the previous successful snapshot.
- A partial run updates only validated companies and reports the missing company IDs.
- A mismatched Instagram handle or Google business identity is rejected.
- The frontend treats network, authorization, and malformed payload failures as unavailable live data.
- No secrets, access tokens, or full third-party payloads are logged or returned to the browser.

## Cost Controls

- One scheduled run per day at 06:00 Asia/Kolkata.
- Four Instagram profiles only.
- Four Google places only.
- Google reviews, images, contacts, and enrichment disabled.
- No user-triggered refresh button in the first release.

Expected usage is approximately US$1 per month at the currently observed Apify rates. Scheduling is enabled only after the first successful end-to-end run and explicit action-time confirmation.

## Testing

- Unit-test external result mapping, identity validation, stale-state calculation, and fallback behavior.
- Verify the tests fail before implementation and pass afterward.
- Run the complete TypeScript build.
- Perform one manual end-to-end sync with all four companies before enabling the schedule.
- Verify the browser shows the four expected follower counts and the correct Google listings.

## Non-Goals

- Meta-only insights such as reach, impressions, stories, saves, shares, and demographics.
- Historical trend storage beyond the latest snapshot.
- Review text ingestion or sentiment analysis.
- User-triggered refreshes.
- Replacing the existing mock revenue, operations, or content-catalog data.

## Security and Privacy

- The Apify API token is never committed or exposed to the frontend.
- The Supabase service-role key remains inside the Edge Function runtime.
- The browser can read only the public marketing snapshot table.
- Only public business data is collected.
- The data-sharing prompt for Apify actor developers remains unapproved.
