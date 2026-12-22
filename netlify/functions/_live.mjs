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
const svcBase = () => (process.env.CENTRAL_SERVICE_URL || '').replace(/\/+$/, '')
const svcSecret = () => process.env.CENTRAL_SERVICE_SECRET || ''

export const geoConfigured = () => !!(geoBase() && geoToken())
export const serviceConfigured = () => !!(svcBase() && svcSecret())

/** The attendance app's own organisation acronyms -> the dashboard's outlet ids. */
const OUTLETS = {
  KAMPAI: 'kampai',
  EMBASSYELAN: 'embassy-elan',
  BASQUE: 'basque',
  EMBASSYRESTAURANT: 'embassy-restaurant',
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

/** Per-type service report counts from the service app's project, or null when not configured. */
async function serviceSnapshot(from, to) {
  if (!serviceConfigured()) return null
  return getJson(`${svcBase()}/functions/v1/manager-service-snapshot?from=${from}&to=${to}`, {
    'x-service-secret': svcSecret(),
    accept: 'application/json',
  })
}

/** Attendance and leaves span a wider window than the aggregates: the tabs show a month at a time. */
const WINDOW_DAYS = 45

export async function liveFeed(tab, req) {
  if (req.method !== 'GET') return null
  if (!sessionValid(req)) return json({ error: 'unauthorized' }, 401)

  const to = addDays(istDate(), 7)   // leaves and roster can sit in the near future
  const from = addDays(istDate(), -WINDOW_DAYS)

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

  if (tab === 'ServiceReports') {
    if (!serviceConfigured()) return null
    let snap
    try { snap = await serviceSnapshot(from, to) } catch { return json({ error: 'upstream' }, 502) }
    const today = istDate()
    const rows = []
    for (const day of snap?.days ?? []) {
      const filed = day.by_type ?? {}
      for (const type of REPORT_TYPES) {
        const n = Number(filed[type.toLowerCase()] ?? 0)
        for (let i = 0; i < n; i += 1) rows.push({ date: day.date, outlet_id: day.outlet, report: type, status: 'filled' })
        // A type is either filed or missed for a day; only a closed day can be missed.
        if (n === 0 && day.date < today) rows.push({ date: day.date, outlet_id: day.outlet, report: type, status: 'missed' })
      }
    }
    return csv(rows, ['date', 'outlet_id', 'report', 'status'])
  }

  return null
}
