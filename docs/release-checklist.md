# Release checklist

Run these in order. Nothing in this list is optional, and a failure stops the release.

## Before the build

1. `node --test --experimental-strip-types tests/*.test.ts` — all tests green. This runs without
   `node_modules`, so it is the one check that always works here.
2. Every edited `.ts`/`.tsx` parses: `npx esbuild@0.23.0 <file> --outfile=/dev/null`. Catches syntax
   errors only, not types.
3. Env vars the release depends on are present on the site, with the right scope (Functions must be
   ticked): `CENTRAL_SUPABASE_URL`, `CENTRAL_SUPABASE_KEY`, `CENTRAL_GEO_URL`, `CENTRAL_GEO_TOKEN`,
   `CENTRAL_SERVICE_URL`, `CENTRAL_SERVICE_SECRET`, `DASH_GOOGLE_SA_JSON`, `DASH_PEOPLE_SHEET_ID`,
   `DASH_TARGETS_SA_JSON` (the leads reader falls back to it), `DASH_LEADS_SHEET_ID` (defaults to the
   known workbook).
   A missing one must degrade to a locked card, never to a zero.
4. Any edge function whose file changed is redeployed from its `docs/deploy/*.inline.ts` and answers
   `401` without its secret before the dashboard is built against it.

## The build

5. Trigger the build deliberately (builds are stopped on this project; a push never deploys).
6. **Read the build log first, not the site.** `tsc -b` runs only inside the Netlify build, so the log
   is the only typecheck this project gets. A type error there means the release stops: fix it and
   rebuild. Do not look at the site until the build is green.
7. Confirm the deploy went live: the deploy id changes and the published URL serves the new bundle.

## After the build

8. Open the deployed URL, sign in with the passcode, and check the tabs the release touched against
   the source: attendance names against the attendance portal for the same day, service reports per
   type against the service app, the aggregates against the central table.
9. Screenshot the live figure beside the source record for anything a person will look at.
10. Row counts on every table touched, before and after. Additive only.
11. Report the deploy id, the commit id, the test count, and anything still locked.
