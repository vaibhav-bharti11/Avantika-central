/**
 * Live feeds from the group's own apps, used instead of the workbook tabs when a source is configured.
 *
 * The rule from the owner: aggregates live in the central table, names never do. So anything that
 * carries a person - attendance, leaves - is read here, at request time, straight from the attendance
 * app's own snapshot, and is never written into central_daily_metrics.
 *
 * Each feed falls back to the workbook when its source is not configured, so nothing regresses.
 */
import { json, sessionValid } from './_auth.mjs'

const geoBase = () => (process.env.CENTRAL_GEO_URL || '').replace(/\/+$/, '')
const geoToken = () => process.env.CENTRAL_GEO_TOKEN || ''
/** The service app's own database, read through one function that returns counts only. */
const mgrBase = () => (process.env.MANAGER_SUPABASE_URL || '').replace(/\/+$/, '')
const mgrKey = () => process.env.MANAGER_SUPABASE_ANON_KEY || ''

export const geoConfigured = () => !!(geoBase() && geoToken())
export const serviceConfigured = () => !!(mgrBase() && mgrKey())

/** The service app's own outlet ids -> the dashboard's outlet ids. */
const SERVICE_OUTLETS = { kampai: 'kampai', 'embassy-elan': 'elan', 'embassy-vasant': 'vasantkunj', basque: 'basque' }

/** The attendance app's own organisation acronyms -> the dashboard's outlet ids. */
const OUTLETS = {
  KAMPAI: 'kampai',
  EMBASSYELAN: 'embassy-elan',
  BASQUE: 'basque',
  EMBASSYRESTAURANT: 'embassy-restaurant',
  // The snapshot names the Vasant Kunj restaurant "Embassy2" internally while it shows it as
  // "Embassy Vasant Kunj". Without these two keys its 230 rows of attendance mapped to nothing and
  // every per-outlet figure for that restaurant was short by them.
  EMBASSY2: 'vasantkunj',
  EMBASSYVASANTKUNJ: 'vasantkunj',
  EMBASSYCATERING: 'embassy-catering',
}

const outletId = (name) => OUTLETS[String(name || '').toUpperCase().replace(/[^A-Z]/g, '')] ?? String(name || '').toLowerCase()

const REPORT_TYPES = ['Opening', 'Closing', 'Briefing', 'Incident']

const istDate = () => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date())

const addDays = (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10)

/** ISO instant -> "HH:MM" on the IST wall clock, which is what the page parses. */
function istTime(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (!Number.isFinite(d.getTime())) return ''
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(d)
  const g = (t) => parts.find((p) => p.type === t)?.value ?? '00'
  return `${g('hour')}:${g('minute')}`
}

const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
const csv = (rows, columns) => new Response(
  [columns.join(','), ...rows.map((r) => columns.map((c) => cell(r[c])).join(','))].join('\n'),
  { headers: { 'content-type': 'text/csv; charset=utf-8', 'cache-control': 'no-store', 'x-source': 'live' } },
)

async function getJson(url, headers) {
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(20000) })
  if (!response.ok) throw new Error(`upstream ${response.status}`)
  return response.json()
}

/**
 * The attendance app mounts its central snapshot under /api: GET <base>/api/central/snapshot.
 * A base that already ends in /api is accepted too, so either shape of the setting works.
 */
export function geoSnapshotUrl(from, to) {
  const base = geoBase()
  const path = /\/api$/.test(base) ? '/central/snapshot' : '/api/central/snapshot'
  return `${base}${path}?from=${from}&to=${to}`
}

/** The attendance app's own snapshot for a window, or null when it is not configured. */
async function geoSnapshot(from, to) {
  if (!geoConfigured()) return null
  return getJson(geoSnapshotUrl(from, to), {
    authorization: `Bearer ${geoToken()}`,
    accept: 'application/json',
  })
}

/**
 * Per-type scheduled and submitted counts, one call per outlet per day.
 *
 * The service app has no endpoint of its own: it is a static app that reads its own database straight
 * from the browser, behind row level security that gives an anonymous key zero rows. So the dashboard
 * calls service_report_counts, a security-definer function on that project that returns four rows of
 * counts for one outlet and one date and nothing else. The alternative, a service-role key on this
 * host, would be read and write to that whole database and is not worth a card.
 */
const SERVICE_CACHE = new Map()
const SERVICE_TTL_MS = 10 * 60 * 1000

async function serviceCounts(from, to) {
  const cacheKey = `${from}|${to}`
  const hit = SERVICE_CACHE.get(cacheKey)
  if (hit && Date.now() - hit.at < SERVICE_TTL_MS) return hit.rows
  const days = []
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(d)
  const jobs = []
  for (const restaurant of Object.keys(SERVICE_OUTLETS)) for (const date of days) jobs.push({ restaurant, date })

  const out = []
  let failed = 0
  let next = 0
  // Bounded parallelism: a month is a few hundred small calls, not a few hundred open sockets.
  const worker = async () => {
    while (next < jobs.length) {
      const { restaurant, date } = jobs[next++]
      const response = await fetch(`${mgrBase()}/rest/v1/rpc/service_report_counts`, {
        method: 'POST',
        headers: {
          apikey: mgrKey(),
          authorization: `Bearer ${mgrKey()}`,
          'content-type': 'application/json',
          accept: 'application/json',
        },
        body: JSON.stringify({ p_restaurant: restaurant, p_date: date }),
        signal: AbortSignal.timeout(20000),
      })
      // One outlet failing is not the card failing: it is left out, and the rest still answer.
      if (!response.ok) { failed += 1; continue }
      let rows
      try { rows = await response.json() } catch { failed += 1; continue }
      out.push({ restaurant, date, rows: Array.isArray(rows) ? rows : [] })
    }
  }
  await Promise.all(Array.from({ length: Math.min(12, jobs.length) }, worker))
  // Everything failed: that is an outage, and the card should say so rather than show an empty month.
  if (!out.length && failed) throw new Error('service upstream failed')
  SERVICE_CACHE.set(cacheKey, { at: Date.now(), rows: out })
  return out
}

/** Attendance and leaves span a wider window than the aggregates: the tabs show a month at a time. */
const WINDOW_DAYS = 45

export async function liveFeed(tab, req) {
  if (req.method !== 'GET') return null
  if (!sessionValid(req)) return json({ error: 'unauthorized' }, 401)

  // A caller that asks for a window gets that window, so a dated card and a ranged card read the same
  // rows. Without one, the feed serves the wider window the tabs need: leaves and roster sit in the
  // near future, attendance and reports run back six weeks.
  const q = new URL(req.url).searchParams
  const qFrom = (q.get('from') || '').trim()
  const qTo = (q.get('to') || '').trim()
  const asked = /^\d{4}-\d{2}-\d{2}$/.test(qFrom) && /^\d{4}-\d{2}-\d{2}$/.test(qTo) && qTo >= qFrom
    && (Date.parse(qTo) - Date.parse(qFrom)) / 864e5 <= 400
  const to = asked ? qTo : addDays(istDate(), 7)
  const from = asked ? qFrom : addDays(istDate(), -WINDOW_DAYS)

  if (tab === 'HRAttendance') {
    if (!geoConfigured()) return null
    let snap
    try { snap = await geoSnapshot(from, to) } catch { return json({ error: 'upstream' }, 502) }
    const rows = []
    for (const day of snap?.days ?? []) {
      for (const person of day.people ?? []) {
        rows.push({
          date: day.date,
          outlet_id: outletId(day.outlet),
          staff_name: person.name ?? '',
          role: person.role ?? '',
          clock_in: istTime(person.clock_in),
          clock_out: istTime(person.clock_out),
          status: String(person.status ?? '').toLowerCase().replace('_', ' '),
        })
      }
    }
    // No names in the snapshot means the app has them switched off; say so rather than showing an
    // empty day as if nobody came to work.
    if (!rows.length) return json({ error: 'names_off' }, 503)
    return csv(rows, ['date', 'outlet_id', 'staff_name', 'role', 'clock_in', 'clock_out', 'status'])
  }

  if (tab === 'HRLeaves') {
    if (!geoConfigured()) return null
    let snap
    try { snap = await geoSnapshot(from, to) } catch { return json({ error: 'upstream' }, 502) }
    const rows = (snap?.leaves ?? []).map((l) => ({
      applied_on: l.applied_on ?? '',
      staff_name: l.staff_name ?? '',
      outlet_id: outletId(l.outlet),
      from_date: l.from_date ?? '',
      to_date: l.to_date ?? '',
      type: l.type ?? '',
      status: l.status ?? '',
    }))
    if (!rows.length && !(snap?.leaves)) return json({ error: 'names_off' }, 503)
    return csv(rows, ['applied_on', 'staff_name', 'outlet_id', 'from_date', 'to_date', 'type', 'status'])
  }

  /**
   * The roster the HR tab needs: who is on shift, when, and in what role. The attendance app keeps one
   * (its own admin route answers /api/admin/roster/:weekStart, behind an admin session this dashboard
   * must not hold), so the snapshot is where it can travel: same token, same shape as names and leaves.
   * Until the app publishes `roster`, this says so instead of showing a week with no shifts.
   */
  if (tab === 'HRRoster') {
    if (!geoConfigured()) return null
    let snap
    try { snap = await geoSnapshot(from, to) } catch { return json({ error: 'upstream' }, 502) }
    const rows = (snap?.roster ?? []).map((r) => ({
      date: String(r.date ?? '').slice(0, 10),
      outlet_id: outletId(r.outlet),
      role: r.role ?? '',
      shift_start: istTime(r.shift_start),
      shift_end: istTime(r.shift_end),
      staff_name: r.staff_name ?? '',
      status: String(r.status ?? '').toLowerCase().replace('_', ' '),
    })).filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.date))
    // The attendance app keeps the roster; until it publishes one there is no such data to serve, which is
    // a source that does not exist yet rather than a server that failed. 404 says that; 503 does not.
    if (!rows.length) return json({ error: 'roster_not_published' }, 404)
    return csv(rows, ['date', 'outlet_id', 'role', 'shift_start', 'shift_end', 'staff_name', 'status'])
  }

  if (tab === 'ServiceReports') {
    if (!serviceConfigured()) return null
    // Same rule as the rest of this function: the asked window when there is one, otherwise the tab's
    // own. A report is never counted outside the dates the caller is looking at.
    const end = asked ? to : istDate()
    const start = asked ? from : addDays(istDate(), -WINDOW_DAYS)
    let counted
    try { counted = await serviceCounts(start, end) } catch { return json({ error: 'upstream' }, 502) }
    const rows = []
    for (const day of counted) {
      for (const t of day.rows) {
        const scheduled = Number(t.scheduled ?? 0)
        const submitted = Number(t.submitted ?? 0)
        const due = Number(t.due ?? 0)
        // A type the app did not expect that day was not missed; it simply was not asked for.
        if (!scheduled) continue
        const kind = String(t.report_type ?? '').toLowerCase()
        const report = REPORT_TYPES.find((x) => x.toLowerCase() === kind) ?? (kind ? kind[0].toUpperCase() + kind.slice(1) : '')
        // One rule, one place: a report is due once its own deadline has passed, awaiting before it,
        // missed after it. The card and the alerts both read this, so they cannot disagree.
        const status = submitted >= scheduled ? 'filled' : due > 0 ? 'missed' : 'awaiting'
        rows.push({ date: day.date, outlet_id: SERVICE_OUTLETS[day.restaurant], report, status })
      }
    }
    return csv(rows, ['date', 'outlet_id', 'report', 'status'])
  }

  return null
}
