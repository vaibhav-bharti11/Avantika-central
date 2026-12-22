# Central snapshot contract (v1)

One contract between the owner dashboard and each of the group's apps. Every app serves the same
JSON from `GET /central/snapshot?from=YYYY-MM-DD&to=YYYY-MM-DD`; the collector writes it into one
table in the central project; the dashboard reads only that table.

Nothing else is exchanged. No app reads another app's database, no app writes into the central
database, and the dashboard never calls an app while a page is loading.

## Request

```
GET /central/snapshot?from=2026-12-01&to=2026-12-21
Authorization: Bearer <per-app token>
```

- `from` and `to` are inclusive business dates in Asia/Kolkata, `to` not before `from`, at most 400 days.
- The token is per app, held in that app's own environment as `CENTRAL_SNAPSHOT_TOKEN`.
- `401` missing or wrong token, `400` bad range, `503` the app has no token configured.
- `Cache-Control: no-store`.

## Response

```json
{
  "system": "walk-in-leads",
  "contract": 1,
  "from": "2026-12-01",
  "to": "2026-12-21",
  "generated_at": "2026-12-21T15:10:00.000Z",
  "days": [
    {
      "date": "2026-12-20",
      "outlet": "Kampai",
      "metrics": {
        "attendance_pct": null,
        "staff_present": null,
        "walkins": 41,
        "reservations": 6,
        "sales": null,
        "rating": 4.3,
        "service_report_completion": null,
        "walkin_guests": 96,
        "repeat_guests": 11,
        "staff_total": null,
        "staff_absent": null,
        "staff_late": null,
        "staff_half_day": null,
        "staff_suspicious_pending": null,
        "staff_on_leave": null,
        "staff_managers_present": null,
        "reports_scheduled": null,
        "reports_submitted": null,
        "reports_missed": null,
        "reports_awaiting": null
      }
    }
  ]
}
```

Rules:

- Every `metrics` object carries **every key**, with `null` where that app has nothing. A missing
  key and a zero mean different things, so neither is used for "unknown".
- `outlet` is one of `Kampai`, `Basque`, `Embassy Elan`, `Embassy Vasant Kunj`, `Embassy Restaurant`,
  `Embassy Catering`. An app that records Embassy as one place says `Embassy Restaurant` and the
  dashboard shows it as the company line, never as either restaurant.
- `date` is the business date; a day with no activity is simply absent.
- No names, phone numbers, guest details or free text: counts and averages only.

## The seven numbers the owner asked for

| key | meaning | unit | who owns it |
| --- | --- | --- | --- |
| `attendance_pct` | staff present / staff expected | 0–100, 1 dp | geo-attendance |
| `staff_present` | people clocked in | count | geo-attendance |
| `walkins` | guest check-ins recorded | count | walk-in-leads |
| `reservations` | bookings held for that date, not cancelled | count | walk-in-leads |
| `sales` | net sales | INR | nobody yet: the Petpooja sheet already carries it, so every app returns null |
| `rating` | guest rating | 0–5, 1 dp | walk-in-leads (guest feedback) |
| `service_report_completion` | reports filed / reports scheduled | 0–100 | manager dashboard |

## Extra keys, kept because the dashboard already shows them

The Systems tab renders party size, repeat guests, staff totals and report counts. They are part of
the same object, null from every app that does not own them, so no existing tile has to change.

| key | meaning | owner |
| --- | --- | --- |
| `walkin_guests` | sum of party size | walk-in-leads |
| `repeat_guests` | guests who had visited before | walk-in-leads |
| `feedback_responses` | guest ratings collected that day | walk-in-leads |
| `customer_numbers_collected` | distinct phone numbers captured that day | walk-in-leads |
| `staff_total` | people expected that day | geo-attendance |
| `staff_absent` | the portal's own absent figure, and only once the day has closed: null while it is open | geo-attendance |
| `staff_late`, `staff_half_day` | counts by the record's own status | geo-attendance |
| `staff_suspicious_pending` | the portal's "suspicious pending" card: every unreviewed flagged punch for the outlet | geo-attendance |
| `staff_on_leave` | people on approved leave that day | geo-attendance |
| `staff_managers_present` | people with a manager role and a clock-in that day | geo-attendance |
| `reports_scheduled`, `reports_submitted`, `reports_missed`, `reports_awaiting` | counts | manager dashboard |

## Names, roster and leaves (opt-in)

An app that holds people may add them behind its own flag, and only then: they are never required, and
a dashboard that does not read them is unaffected. GeoAttend publishes them when
`CENTRAL_INCLUDE_NAMES=true`:

```json
"days": [
  {
    "date": "2026-12-20",
    "outlet": "KAMPAI",
    "people": [
      { "name": "Asha", "role": "EMPLOYEE", "clock_in": "2026-12-20T12:40:00.000Z", "clock_out": "2026-12-20T21:10:00.000Z", "status": "PRESENT" }
    ]
  }
],
"leaves": [
  { "staff_name": "Asha", "outlet": "KAMPAI", "applied_on": "2026-12-18", "from_date": "2026-12-20", "to_date": "2026-12-21", "type": "CASUAL", "status": "APPROVED" }
]
```

- `days[].people` is one row per person who clocked in that day; `status` is the status the clock-in
  carried at punch time.
- `leaves` is every approved leave overlapping the window, one row per request.
- `outlet` here is the app's own organisation acronym, not the dashboard's name: the reader maps it.
- **Roster** travels the same way, and the dashboard asks for it today: an app that owns shifts adds a
  top-level `roster` array when its own flag is on, one row per person per day:

  ```json
  "roster": [
    { "date": "2026-12-21", "outlet": "KAMPAI", "staff_name": "Asha", "role": "EMPLOYEE",
      "shift_start": "2026-12-21T06:30:00.000Z", "shift_end": "2026-12-21T15:00:00.000Z", "status": "SCHEDULED" }
  ]
  ```

  `date` is the business date, `outlet` the app's own organisation acronym (the reader maps it), and
  `shift_start`/`shift_end` ISO instants the reader turns into the outlet's local clock time. Until an
  app sends `roster`, the dashboard's HR tab says the roster is not connected - it never shows a week
  with no shifts. Why the snapshot and not the app's admin route: that route needs an admin session,
  and this dashboard must not hold a person's login.
- Payroll is **not** part of this contract yet. It needs its own shape decision.

These arrays are read at request time by the dashboard's own function and are never written into the
central table, which holds aggregates only.

`EMBASSY2` is deliberately left unmapped: it is an organisation in the attendance app whose outlet
nobody has confirmed, so its rows are counted in `skipped` rather than guessed to be Vasant Kunj. That
is intended behaviour, not a bug - map it the day its owner says which restaurant it is.

## Window totals

A daily count cannot be added up into a range total: a guest who came on three days is one number in
the range and three in the sum. So the response also carries, per outlet, the exact figure for the
window that was asked for:

```json
"totals": [
  { "outlet": "Kampai", "metrics": { "...": null, "customer_numbers_collected": 412 } }
]
```

`totals` is optional; an app that has no range figure omits it. The dashboard uses it for
"numbers collected in the range" and falls back to nothing rather than to a sum of daily counts.

## Notifications

A write should not wait for the next scheduled pass. Two ways in, both to the collector, both with
`Authorization: Bearer <NOTIFY_SECRET>`:

- **push**: `POST /central-notify` with `{ "system": "...", "windows": [{ from, to, days, totals }] }`,
  which the app fills with the windows it just recomputed. The walk-in app does this on every check-in,
  booking and feedback submission.
- **pull**: `POST /central-notify` with `{ "system": "...", "refresh": [{ from, to }] }`, which makes the
  collector fetch those windows from that app itself. This is for apps that can only signal "something
  changed", such as a database trigger, so a single count never overwrites a day's totals.

A missed notification is covered by the six-hourly reconcile pass, which collects every window again.

## Collector and staleness

The collector runs on a schedule, calls each app, and upserts into
`central_daily_metrics (system, outlet, date, metrics, fetched_at)` in the central project.
`fetched_at` is when that row was last refreshed from its app. The dashboard reads that table and
shows the age of the figure; a stale row keeps its last good numbers instead of falling to zero.
