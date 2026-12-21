# GeoAttend: GET /central/snapshot

GeoAttend is the one app whose repository is not reachable from here (`jojinkey/geo-attendance` is
private; `git ls-remote` asks for credentials and the GitHub API answers 404). Everything below is
derived from its deployed admin portal, not from its source, so the route has to be added by whoever
holds the repo. The contract itself is in `docs/central-snapshot-contract.md`.

## What its portal already proves

- Sign-in: `POST /api/auth/login {email, password}` → `data.accessToken`; `POST /api/auth/login {phone, pin}` also exists.
  Requests carry `Authorization: Bearer <accessToken>`. Unauthenticated calls answer `401 {"success":false,"error":"No token provided"}`.
- Routes that exist today (from the deployed bundle): `/api/admin/attendance`, `/api/admin/attendance/summary`,
  `/api/admin/attendance/daily-export`, `/api/admin/attendance/payroll`, `/api/admin/roster/:weekStart`,
  `/api/admin/leaves`, `/api/admin/dashboard/summary`, `/api/admin/users`.
- Attendance records carry `{ user: { name, email, role, org: { id, name } }, org: { id, name }, geofence,
  type: "CLOCK_IN" | "CLOCK_OUT", status: "PRESENT" | "LATE" | "HALF_DAY" | "ABSENT", timestamp, ... }`.
- Leaves carry `{ user, type, startDate, endDate, status, createdAt, ... }`.
- The roster is per week: `GET /api/admin/roster/:weekStart` → `{ employees: [...], sections, defaultShift }`.

## What the route has to return

Per outlet per business date, in Asia/Kolkata, from the seven-number contract:

| metric | how to compute it |
| --- | --- |
| `staff_present` | distinct people with a clock-in that day |
| `staff_total` | people expected that day (roster for that weekday, else active staff on the books) |
| `attendance_pct` | `staff_present / staff_total * 100`, one decimal |
| `staff_absent` | `staff_total - staff_present`, minus people on approved leave |
| `staff_late`, `staff_half_day` | counts by the record's own `status` |
| everything else | `null` |

Two decisions belong to GeoAttend's owner, not to this document:

1. **What "expected" means.** Roster-based is fairer and matches the dashboard's "against roster" wording;
   headcount-based is simpler. Whichever is chosen, `attendance_pct` and `staff_total` must agree with it.
2. **What an outlet is called.** Its portal names outlets in its own `org.name` (`Kampai`, `Embassy Elan`,
   and an `Embassy2` that memory says is unconfirmed). The contract accepts only the six canonical names;
   map `Embassy2` explicitly once its owner confirms which restaurant it is. Until then leave those rows out
   rather than guessing — the collector skips an unknown outlet and counts it.

## Reference handler

Drop-in shape, not runnable here. Replace `db` with whatever the backend already uses; keep the aggregation
in SQL, not by paging the punch list.

```js
// GET /central/snapshot?from=&to=   Authorization: Bearer <CENTRAL_SNAPSHOT_TOKEN>
router.get('/central/snapshot', async (req, res) => {
  const expected = process.env.CENTRAL_SNAPSHOT_TOKEN
  if (!expected) return res.status(503).json({ error: 'Central snapshot is not configured.' })
  if (!timingSafeEqual(req.get('authorization') || '', `Bearer ${expected}`)) {
    return res.status(401).json({ error: 'Central snapshot authorization required.' })
  }
  const { from, to } = req.query
  if (!validDate(from) || !validDate(to) || to < from) return res.status(400).json({ error: 'Choose a valid date range.' })

  const rows = await db.query(`
    with expected as (
      -- one row per outlet per date: who was rostered that weekday
      select org_id, day, count(distinct user_id) as staff_total
      from roster_shifts where day between $1 and $2 group by org_id, day
    ), actual as (
      select org_id,
             (timestamp at time zone 'Asia/Kolkata')::date as day,
             count(distinct user_id) filter (where type = 'CLOCK_IN') as present,
             count(distinct user_id) filter (where status = 'LATE') as late,
             count(distinct user_id) filter (where status = 'HALF_DAY') as half_day
      from attendance_records
      where (timestamp at time zone 'Asia/Kolkata')::date between $1 and $2
      group by 1, 2
    )
    select coalesce(e.org_id, a.org_id) as org_id, coalesce(e.day, a.day) as day,
           coalesce(e.staff_total, 0) as staff_total, coalesce(a.present, 0) as present,
           coalesce(a.late, 0) as late, coalesce(a.half_day, 0) as half_day
    from expected e full join actual a on a.org_id = e.org_id and a.day = e.day
  `, [from, to])

  res.set('cache-control', 'no-store').json({
    system: 'geo-attendance',
    contract: 1,
    from, to,
    generated_at: new Date().toISOString(),
    days: rows.map((r) => ({
      date: r.day,
      outlet: OUTLET_NAMES[r.org_id],           // null entries are dropped by the collector
      metrics: {
        attendance_pct: r.staff_total ? Math.round((1000 * r.present) / r.staff_total) / 10 : null,
        staff_present: r.present,
        walkins: null, reservations: null, sales: null, rating: null, service_report_completion: null,
        walkin_guests: null, repeat_guests: null, feedback_responses: null,
        staff_total: r.staff_total, staff_absent: Math.max(0, r.staff_total - r.present),
        staff_late: r.late, staff_half_day: r.half_day,
        reports_scheduled: null, reports_submitted: null, reports_missed: null, reports_awaiting: null,
      },
    })).filter((d) => d.outlet),
  })
})
```

The table and column names above are placeholders: the repository decides them. The contract, the token
check and the response shape are the parts that must match this file exactly.

## What the dashboard does with it

Nothing, until the collector writes it into `central_daily_metrics`. The dashboard reads only that table, so
a GeoAttend outage leaves its last good numbers on screen with an "as of" stamp, never a zero.
