# Live Marketing Data Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show a daily cached snapshot of public Instagram profile metrics and Google ratings for all four Avantika brands without exposing third-party credentials in the React application.

**Architecture:** A public-read Supabase Edge Function serves cached rows from a private `marketing_metrics` table. An authenticated daily POST to the same function runs two narrowly configured Apify actors, validates the four expected businesses, and upserts the latest successful results. The React client uses native `fetch`, falls back cleanly, and distinguishes live public data from unavailable Meta-only insights.

**Tech Stack:** React 18, TypeScript, Vite, Node's built-in test runner, Supabase Postgres/Edge Functions, Apify HTTP API.

**Spec:** `docs/superpowers/specs/2026-09-21-live-marketing-data-design.md`

## Global Constraints

- Refresh automatically once per day at 06:00 Asia/Kolkata (00:30 UTC).
- Collect exactly four Instagram profiles and four Google places.
- Disable Google review text, images, contacts, enrichment, and all optional paid add-ons.
- Never expose the Apify token, Supabase service-role key, or sync secret to the browser.
- Preserve the last successful database snapshot when any upstream request fails.
- Label Meta-only mock metrics as demo data.
- Add no frontend runtime dependency.
- Preserve unrelated uncommitted user changes.
- Do not stage or commit files that were already dirty or untracked before implementation; leave overlapping dashboard edits for user review while committing only isolated new integration files.

---

### Task 1: Live marketing data contract and client parser

**Files:**
- Create: `src/services/marketingData.ts`
- Create: `tests/marketingData.test.ts`
- Modify: `package.json`

**Interfaces:**
- Consumes: JSON rows returned by the public Supabase function.
- Produces: `MarketingMetric`, `MarketingDataByCompany`, `normalizeMarketingRows()`, `isMarketingMetricFresh()`, `selectFollowerCount()`, and `fetchMarketingData()`.

- [ ] **Step 1: Add the failing parser and freshness tests**

Create tests that import the missing production module and assert these hand-derived behaviors:

```ts
test('normalizes valid rows and rejects unknown companies', () => {
  const result = normalizeMarketingRows([
    {
      company_id: 'basque',
      instagram_username: 'experiencebasque',
      instagram_followers: 8700,
      instagram_following: 60,
      instagram_posts: 571,
      instagram_profile_picture_url: 'https://example.com/basque.jpg',
      instagram_biography: 'Eat. Drink. Play.',
      google_title: 'Basque',
      google_rating: 4.6,
      google_review_count: 812,
      google_maps_url: 'https://maps.google.com/?cid=1',
      refreshed_at: '2026-09-21T00:30:00.000Z',
    },
    { company_id: 'unknown' },
  ])

  assert.equal(result.basque?.instagramFollowers, 8700)
  assert.equal(result.basque?.googleRating, 4.6)
  assert.equal(Object.keys(result).length, 1)
})

test('marks snapshots stale after 36 hours', () => {
  const metric = metricFixture('2026-09-20T00:00:00.000Z')
  assert.equal(isMarketingMetricFresh(metric, Date.parse('2026-09-21T11:59:59.000Z')), true)
  assert.equal(isMarketingMetricFresh(metric, Date.parse('2026-09-21T12:00:01.000Z')), false)
})

test('prefers a live follower count including zero', () => {
  assert.equal(selectFollowerCount({ instagramFollowers: 0 }, 1234), 0)
  assert.equal(selectFollowerCount(undefined, 1234), 1234)
})
```

- [ ] **Step 2: Run the test and verify RED**

Run: `node --test --experimental-strip-types tests/marketingData.test.ts`  
Expected: FAIL because `src/services/marketingData.ts` does not exist.

- [ ] **Step 3: Implement the minimum client contract**

Implement strict company-ID validation, numeric coercion only for finite values, a 36-hour freshness threshold, follower fallback, and a fetch helper that throws on non-2xx responses before normalizing the JSON array.

- [ ] **Step 4: Add the test script**

Add to `package.json`:

```json
"test": "node --test --experimental-strip-types tests/*.test.ts"
```

- [ ] **Step 5: Run the tests and verify GREEN**

Run: `npm test`  
Expected: all client parser tests pass with zero failures.

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json src/services/marketingData.ts tests/marketingData.test.ts
git commit -m "feat: add live marketing data client contract"
```

---

### Task 2: React loading hook and honest live-data UI

**Files:**
- Create: `src/hooks/useMarketingData.ts`
- Modify: `src/data/analyticsData.ts`
- Modify: `src/views/CompanyWorkspace.tsx`
- Modify: `tests/marketingData.test.ts`

**Interfaces:**
- Consumes: `fetchMarketingData()` and `VITE_MARKETING_DATA_URL`.
- Produces: `useMarketingData()` returning `{ data, loading, error }`; the company workspace consumes `data[companyId]`.

- [ ] **Step 1: Add a failing display-selection test**

Add a test proving a live metric overrides the seeded follower count and an absent live metric preserves the seeded value. Run `npm test` and verify it fails because the display selector is missing.

- [ ] **Step 2: Implement the smallest hook and selector**

Use one `useEffect` and one `useState` object. If `VITE_MARKETING_DATA_URL` is absent, expose an unavailable state without making a request. Do not add retry, cache, or refresh-button machinery.

- [ ] **Step 3: Correct the four public Instagram links**

Update `COMPANIES` to these exact handles and URLs:

```ts
basque: 'experiencebasque'
kampai: 'experiencekampai'
embassyR: 'theembassyindia'
embassyC: 'the_embassycatering'
```

- [ ] **Step 4: Add the live summary to `CompanyWorkspace`**

Render four compact values after the workspace header:

- Instagram followers, using the live value when present.
- Instagram post count.
- Google rating.
- Google review count.

Show `Live public data`, `Stale`, or `Live data unavailable` based on the hook state and 36-hour freshness calculation. Replace the static header sync text with the live timestamp when available.

- [ ] **Step 5: Label private metrics honestly**

Add `Demo data — Meta access required` to the Instagram Reach, Stories, Reels, Content, Audience, and Correlation tab content. The live current-follower card uses `selectFollowerCount()`; reach, impressions, visits, story, reel, and audience values retain their existing mock data but cannot carry a live label.

- [ ] **Step 6: Verify client behavior**

Run: `npm test`  
Expected: all tests pass.  
Run: `npm run build`  
Expected: TypeScript and Vite complete with exit code 0.

- [ ] **Step 7: Record the isolated integration changes**

```bash
git add src/hooks/useMarketingData.ts tests/marketingData.test.ts
git commit -m "feat: add live marketing data loading"
```

Leave `src/data/analyticsData.ts` and `src/views/CompanyWorkspace.tsx` unstaged because they existed as untracked user work before this implementation.

---

### Task 3: Supabase schema and Apify result mapping

**Files:**
- Create: `supabase/migrations/202609210001_live_marketing_data.sql`
- Create: `supabase/functions/_shared/marketing.ts`
- Create: `tests/marketingSync.test.ts`

**Interfaces:**
- Consumes: raw rows from `apify/instagram-profile-scraper` and `compass/crawler-google-places`.
- Produces: `mapInstagramResults()`, `mapGoogleResults()`, and `mergeMarketingSnapshots()` for the Edge Function.

- [ ] **Step 1: Add failing mapper tests**

Use complete fixtures for all four verified Instagram rows and four Google rows. Assert exact internal company IDs, follower counts, ratings, and review counts. Add a separate test proving a Google title that fails its company's identity tokens is rejected.

- [ ] **Step 2: Run the mapper tests and verify RED**

Run: `npm test`  
Expected: FAIL because `supabase/functions/_shared/marketing.ts` does not exist.

- [ ] **Step 3: Implement fixed source configuration and validation**

Use these Instagram handles and Google search strings:

```ts
basque: 'Basque Malsi Dehradun'
kampai: 'Kampai Worldmark 1 Aerocity New Delhi'
embassyR: 'The Embassy Restaurant Connaught Place New Delhi'
embassyC: 'The Embassy Catering Okhla Phase 1 New Delhi'
```

Require the actor result's `searchString` to equal the configured query and require normalized title tokens for the expected brand. Reject missing or non-finite follower, rating, or review values.

- [ ] **Step 4: Create the private snapshot table**

Create `marketing_metrics` with the columns and company-ID check constraint from the design spec. Enable row-level security and create no anonymous table policy; browser reads go through the Edge Function.

- [ ] **Step 5: Run tests and SQL lint checks**

Run: `npm test`  
Expected: all mapper and client tests pass.  
Run: `git diff --check -- supabase tests`  
Expected: no whitespace errors.

- [ ] **Step 6: Commit**

```bash
git add supabase/migrations/202609210001_live_marketing_data.sql supabase/functions/_shared/marketing.ts tests/marketingSync.test.ts
git commit -m "feat: add marketing snapshot schema and mapping"
```

---

### Task 4: Supabase Edge Function

**Files:**
- Create: `supabase/functions/marketing-data/index.ts`
- Create: `supabase/functions/marketing-data/deno.json`
- Modify: `tests/marketingSync.test.ts`

**Interfaces:**
- Consumes: `APIFY_TOKEN`, `SYNC_SECRET`, `SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY` environment variables.
- Produces: unauthenticated `GET /functions/v1/marketing-data` for selected cached fields and secret-authenticated `POST /functions/v1/marketing-data` for one sync.

- [ ] **Step 1: Add a failing request-validation test**

Extract and test a pure `isAuthorizedSyncRequest(provided, expected)` helper. Assert empty, missing, and wrong values are denied and an exact non-empty match is accepted. Run `npm test` and verify RED.

- [ ] **Step 2: Implement the function**

For `GET`, fetch selected columns from Supabase REST with the service-role key and return the array with permissive read-only CORS headers. For `POST`, require `x-sync-secret`, call the two Apify synchronous dataset endpoints, validate and merge results, and upsert only complete per-company rows. Return `{ updatedCompanyIds, missingCompanyIds, refreshedAt }`.

- [ ] **Step 3: Apply cost-bound actor inputs**

Instagram input contains exactly four usernames. Google input contains exactly four search strings, `maxCrawledPlacesPerSearch: 1`, and disables reviews, images, contacts, web results, questions, and enrichment.

- [ ] **Step 4: Verify locally**

Run: `npm test`  
Expected: all tests pass.  
Run: `npm run build`  
Expected: exit code 0.  
Run: `git diff --check -- supabase/functions`  
Expected: no whitespace errors.

- [ ] **Step 5: Commit**

```bash
git add supabase/functions/marketing-data tests/marketingSync.test.ts
git commit -m "feat: add secure marketing sync function"
```

---

### Task 5: Deploy, seed, connect, and schedule

**Files:**
- Create: `.env.example`
- Modify locally only: `.env.local`

**Interfaces:**
- Consumes: the existing Supabase project `qabtetckvhwqbflvkejq`, an Apify API token, and a generated sync secret.
- Produces: the deployed table/function, an initial four-company snapshot, and the frontend's public function URL.

- [ ] **Step 1: Prepare the deployment without secrets**

Link the existing project, dry-run the migration, and prepare the function deployment. Do not create, copy, or submit an Apify token until action-time confirmation is obtained.

- [ ] **Step 2: Obtain action-time confirmation and create restricted access**

Explain that the next UI action creates a persistent Apify API token and stores it as a Supabase secret. After confirmation, create the token, set `APIFY_TOKEN`, generate/set `SYNC_SECRET`, and never print either value.

- [ ] **Step 3: Apply the database migration and deploy the function**

Deploy `marketing-data` with JWT verification disabled because `GET` is intentionally public and `POST` has its own secret. Verify the function's unauthenticated GET returns an empty array before the first sync.

- [ ] **Step 4: Verify Google place identity before accepting spend**

Prepare the four fixed search strings and request action-time confirmation for the first Google Maps/Instagram sync. Run it once, then verify all four returned Google titles/addresses and all four Instagram usernames before accepting the snapshot.

- [ ] **Step 5: Connect the frontend**

Set `.env.local` without committing it:

```text
VITE_MARKETING_DATA_URL=https://qabtetckvhwqbflvkejq.supabase.co/functions/v1/marketing-data
```

Add the same variable to the deployment environment if the dashboard is hosted remotely.

- [ ] **Step 6: Verify the application end to end**

Run: `npm test`  
Expected: zero failures.  
Run: `npm run build`  
Expected: exit code 0.  
Open the local application and verify all four workspaces show the correct Instagram values, correct Google listing, and `Live public data`.

- [ ] **Step 7: Enable the daily schedule after action-time confirmation**

Create one Supabase schedule for `00:30 UTC` with a POST to the function and the stored sync secret. Confirm the next run time corresponds to 06:00 Asia/Kolkata and that no duplicate schedule exists.

- [ ] **Step 8: Commit non-secret deployment documentation**

```bash
git add .env.example
git commit -m "docs: document live marketing endpoint"
```

---

### Task 6: Final verification and handoff

**Files:**
- Review only: all files changed by Tasks 1-5.

**Interfaces:**
- Consumes: the completed branch, live Supabase endpoint, and first successful sync.
- Produces: verified implementation evidence and a clear record of the remaining Meta limitation.

- [ ] **Step 1: Run complete verification**

Run: `npm test && npm run build`  
Expected: tests report zero failures and build exits 0.

- [ ] **Step 2: Inspect repository scope**

Run: `git status --short` and `git diff --stat main...HEAD`. Confirm only planned integration files and the pre-existing user changes are present; do not stage unrelated user work.

- [ ] **Step 3: Verify live values in the browser**

Confirm the four workspaces show the same follower counts as the first successful dataset and that the Google listing title matches each brand. Confirm private Meta-only sections carry the demo label.

- [ ] **Step 4: Document the known limitation**

Report that reach, impressions, story metrics, profile visits, and demographic insights remain unavailable until the relevant Facebook/Meta credentials are restored.
