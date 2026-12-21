# Going live: what has to be configured, in order

Each step names who does it. "Me" means the agent, in the working copies, once the item before it exists.
Nothing here is deployed or pushed yet.

| # | Step | Who | What it needs |
| --- | --- | --- | --- |
| 1 | Give me the central Supabase project ref and a service_role key | Him, via vault | Project ref + service key |
| 2 | Apply the two tables (`central_daily_metrics`, `central_range_metrics`) | Me, if he gives the database connection string; otherwise he pastes `supabase/migrations/202612210001_central_daily_metrics.sql` into the SQL editor | DB connection string or one paste |
| 3 | Generate the four secrets: `COLLECT_SECRET`, `NOTIFY_SECRET`, and one `CENTRAL_SNAPSHOT_TOKEN` per app | Me | Nothing; I generate them and hand them over as vault entries |
| 4 | Deploy the walk-in-leads snapshot + notifier: push `src/central.mjs`, `src/central-notify.mjs`, the route in `src/server.mjs` to Antideploy | Him, or me with Antideploy access | Its env: `CENTRAL_SNAPSHOT_TOKEN`, `CENTRAL_NOTIFY_URL`, `CENTRAL_NOTIFY_TOKEN` |
| 5 | Deploy the manager dashboard function `central-snapshot` | Him (Supabase CLI or dashboard) | Its secret: `CENTRAL_SNAPSHOT_TOKEN` |
| 6 | Turn on the manager report trigger (optional; the 6-hour reconcile covers it without) | Him | `alter database postgres set app.central_notify_url / app.central_notify_token`, and pg_net enabled |
| 7 | GeoAttend: add `GET /central/snapshot` (spec in `geo-attendance-central-snapshot.md`) | Him or its developer, or me with repo access | Its env: `CENTRAL_SNAPSHOT_TOKEN` |
| 8 | Deploy `central-collect` and `central-notify` to the central project | Me with the project ref and service key, or him | `CENTRAL_APPS` (each app's URL + token), `COLLECT_SECRET`, `NOTIFY_SECRET` |
| 9 | Schedule the six-hour reconcile (`supabase/scheduler-central.sql`) | Him, one paste in the SQL editor | The deployed function URL + `COLLECT_SECRET` |
| 10 | Set the dashboard's `CENTRAL_SUPABASE_URL` and `CENTRAL_SUPABASE_KEY` in Netlify, then deploy the dashboard | Him approves the deploy; I do the rest | The central project ref + service key |
| 11 | Flip `DASH_SHEET_ONLY_FINANCE=on` once all four system tabs read from the central table | Me, on his word | Nothing |

What I can finish alone, once given the keys: steps 2, 3, 8, 10 and 11.
What only he (or someone with that account) can do: 1, 4, 5, 6, 7, 9.

## What goes dark when the sheet is finance-only

With `DASH_SHEET_ONLY_FINANCE=on` the workbook answers only for Petpooja finance, targets and marketing.
These blocks currently fall back to a workbook tab and would show their "not connected" state instead:

| Block | Where | Real source available? |
| --- | --- | --- |
| Walk-in guests | Systems tab | Yes: walk-in-leads, built and tested |
| Guest feedback | Systems tab | Yes: walk-in-leads, built and tested |
| Staff attendance | Systems tab, Attendance tab, HR tab | No: GeoAttend route not written (repo private) |
| Service reports | Systems tab | Yes: manager dashboard, built; needs its deploy |
| Smoke / pest lines under Service reports | Systems tab | No: not in the seven-number contract |
| Attendance register, roster, leaves, payroll | HR tab | No: the contract carries daily counts, not people |
| Leads funnel, stages, cost per lead | Marketing and Events tabs | No: the contract has no per-lead rows |
| Events, offers, competitors, review text | Events, Competitors, Brand Health | No source in any of the three apps |

The empty-state copy on those cards still says "send a ... tab". That copy is now wrong and should be
changed when he is ready to look at it; I have not touched it because copy was out of scope.
