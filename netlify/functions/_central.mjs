import { saJsonOf } from './_sa.mjs'
/**
 * Reads the central table the collector fills (public.central_daily_metrics) and serves it in the
 * exact shape of the sheet tabs the dashboard already renders. Server side only: the key never
 * reaches the browser, and this module never calls a source app.
 *
 * A row carries the app it came from, the outlet, the business date, the contract metrics and the
 * time it was last fetched. A stale row keeps its last good numbers; the stamp says how old it is,
 * so a figure is never replaced by a zero.
 */

const TIMEOUT_MS = 20000

const base = () => (process.env.CENTRAL_SUPABASE_URL || '').replace(/\/+$/, '')
// Server-side only. The service key is what reads these tables once the anon SELECT policies are
// dropped; the publishable key stays as a fallback for local runs that have no service key yet, and
// both are read from the function environment, never from the bundle.
const key = () => process.env.CENTRAL_SUPABASE_SERVICE_KEY || process.env.CENTRAL_SUPABASE_KEY || ''
export const centralConfigured = () => !!(base() && key())

export function istStamp(value) {
  const date = value instanceof Date ? value : new Date(value)
  if (!Number.isFinite(date.getTime())) return ''
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(date)
  const g = (t) => parts.find((p) => p.type === t)?.value ?? '00'
  return `${g('year')}-${g('month')}-${g('day')} ${g('hour')}:${g('minute')} IST`
}

export const istDate = () => istStamp(new Date()).slice(0, 10)
export const addDays = (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10)

/** "as of 18:40 IST (2h old)" — the age is part of the stamp the page already prints. */
function stampWithAge(fetchedAt) {
  const at = new Date(fetchedAt)
  const stamp = istStamp(at)
  const hours = (Date.now() - at.getTime()) / 3600000
  if (!Number.isFinite(hours) || hours < 3) return stamp
  return `${stamp} (${hours < 48 ? `${Math.round(hours)}h` : `${Math.round(hours / 24)}d`} old)`
}

const cell = (v) => {
  const s = v === null || v === undefined ? '' : String(v)
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function csvResponse(rows, columns, source) {
  const lines = [columns.join(',')]
  for (const row of rows) lines.push(columns.map((c) => cell(row[c])).join(','))
  return new Response(lines.join('\n'), {
    headers: { 'content-type': 'text/csv; charset=utf-8', 'cache-control': 'no-store', 'x-source': source },
  })
}

export const TAB_COLUMNS = {
  SysWalkinDaily: ['date_ist', 'outlet', 'guests', 'pax_total', 'repeat_guests', 'src_walkin', 'src_district', 'src_eazydiner', 'src_dineout', 'src_other', 'captured_at_ist'],
  SysFeedbackDaily: ['date_ist', 'outlet', 'responses', 'avg_rating', 'avg_food', 'avg_service', 'captured_at_ist'],
  SysAttendanceDaily: ['date_ist', 'outlet', 'staff_total', 'present', 'absent', 'late', 'half_day', 'suspicious_pending', 'on_leave', 'managers_present', 'captured_at_ist'],
  SysServiceDaily: ['date_ist', 'outlet', 'reports_scheduled', 'submitted', 'awaiting', 'missed', 'completion_pct', 'captured_at_ist'],
}

async function readCentral(from, to) {
  const url = `${base()}/rest/v1/central_daily_metrics?select=system,outlet,date,metrics,fetched_at` +
    `&date=gte.${from}&date=lte.${to}&order=date.asc&limit=20000`
  const response = await fetch(url, {
    headers: { apikey: key(), authorization: `Bearer ${key()}`, accept: 'application/json' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  if (!response.ok) return null
  const rows = await response.json()
  return Array.isArray(rows) ? rows : null
}

/** One merged row per outlet and business date, plus the newest fetched_at behind it. */
function merge(rows) {
  const merged = new Map()
  for (const row of rows) {
    const id = `${row.date}|${row.outlet}`
    const current = merged.get(id) ?? { date: row.date, outlet: row.outlet, metrics: {}, sources: {}, fetchedAt: row.fetched_at }
    // A row that has nothing for a key carries null, and the apps overlap: the manager snapshot
    // publishes every contract key, so assigning blindly let its nulls overwrite walk-in's real
    // walkins for the same outlet and day. Only a real value may win, whatever order the rows come in.
    for (const [k, v] of Object.entries(row.metrics || {})) {
      if (v !== null && v !== undefined) {
        current.metrics[k] = v
        // Which fetch supplied each number: a merged row can carry several apps' figures, and its
        // stamp must be the age of the fetch behind the numbers it actually shows, not the newest one.
        current.sources[k] = row.fetched_at
      }
    }
    if (Date.parse(row.fetched_at) > Date.parse(current.fetchedAt)) current.fetchedAt = row.fetched_at
    merged.set(id, current)
  }
  return [...merged.values()]
}

/**
 * The workbook's own rows for a tab, as objects keyed by header. Used to keep the history a live tab
 * would otherwise replace: the central table only starts when the collector first ran.
 */
async function workbookRows(tab) {
  const saJson = process.env.DASH_GOOGLE_SA_JSON
  const sheetId = process.env.DASH_SHEET_ID || '1ZRZZ149rOMP97IJeBgEXgcqGEHhUu1Y61zN5GSMw9oU'
  let text = ''
  if (saJson) {
    const { createSign } = await import('node:crypto')
    const sa = saJsonOf(saJson)
    const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
    const now = Math.floor(Date.now() / 1000)
    const head = b({ alg: 'RS256', typ: 'JWT' })
    const claim = b({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/spreadsheets.readonly', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3000 })
    const sig = createSign('RSA-SHA256').update(`${head}.${claim}`).sign(sa.private_key).toString('base64url')
    const token = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${claim}.${sig}` }),
    })
    if (!token.ok) return []
    const access = (await token.json()).access_token
    const response = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/${encodeURIComponent(tab)}?valueRenderOption=FORMATTED_VALUE`, {
      headers: { authorization: `Bearer ${access}` },
    })
    if (!response.ok) return []
    const { values = [] } = await response.json()
    if (!values.length) return []
    const header = values[0].map((h) => String(h ?? '').trim())
    return values.slice(1).map((row) => Object.fromEntries(header.map((h, i) => [h, row[i] ?? ''])))
  }
  const url = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(sheetId)}/gviz/tq?tqx=out:csv&headers=1&sheet=${encodeURIComponent(tab)}`
  const response = await fetch(url, { headers: { accept: 'text/csv' } })
  if (!response.ok || !(response.headers.get('content-type') || '').includes('csv')) return []
  text = await response.text()
  if (!text || text.trimStart().startsWith('<')) return []
  const lines = text.trim().split('\n').map((line) => line.match(/"([^"]*)"|[^,]+/g)?.map((c) => c.replace(/^"|"$/g, '').replace(/""/g, '"')) ?? [])
  if (!lines.length) return []
  const header = lines[0].map((h) => h.trim())
  return lines.slice(1).map((row) => Object.fromEntries(header.map((h, i) => [h, row[i] ?? ''])))
}

/**
 * Central is authoritative for every outlet and date it has a row for. The workbook contributes only
 * the dates central has nothing for - the days before the collector existed - and never the absent
 * column: a workbook absent is a subtraction, and letting it into a central row would dress a derived
 * number in that row's fresh timestamp.
 */
/** Columns only the workbook has. They ride along even on a date central owns, because central has
 *  no equivalent to overwrite them with; absent is never one of them. */
const WORKBOOK_ONLY_COLUMNS = new Set(['src_walkin', 'src_district', 'src_eazydiner', 'src_dineout', 'src_other'])

function unionWithWorkbook(centralRows, sheetRows, columns) {
  const key = (r) => `${r.date_ist}|${r.outlet}`
  const out = new Map(centralRows.map((r) => [key(r), r]))
  for (const row of sheetRows) {
    if (!row.date_ist) continue
    const k = key(row)
    const existing = out.get(k)
    if (existing) {
      // Central owns this date. Only the columns central cannot supply are taken from the workbook.
      for (const c of columns) {
        if (!WORKBOOK_ONLY_COLUMNS.has(c)) continue
        const v = row[c]
        if ((existing[c] === undefined || existing[c] === '') && v !== undefined && v !== null) existing[c] = v
      }
      continue
    }
    const filled = {}
    for (const c of columns) {
      if (c === 'absent') continue
      const v = row[c]
      if (v !== undefined && v !== null) filled[c] = v
    }
    out.set(k, filled)
  }
  return [...out.values()].sort((a, b) => (a.date_ist === b.date_ist ? String(a.outlet).localeCompare(String(b.outlet)) : String(a.date_ist).localeCompare(String(b.date_ist))))
}

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : '')

/** A sheet tab served from the central table, or null to keep the workbook read. */
export async function liveTab(tab, request) {
  if (!centralConfigured()) return null
  const url = new URL(request.url)
  const to = url.searchParams.get('to') || istDate()
  const from = url.searchParams.get('from') || addDays(to, -119)
  const rows = await readCentral(from, to)
  if (!rows) return null
  const days = merge(rows)
  /** The age of the fetch behind the numbers this row shows, not the newest fetch in the table. */
  const stampFor = (d, keys) => {
    let at = 0
    for (const k of keys) {
      const t = Date.parse(d.sources?.[k] ?? '')
      if (Number.isFinite(t) && t > at) at = t
    }
    return at ? stampWithAge(new Date(at).toISOString()) : ''
  }

  if (tab === 'SysWalkinDaily') {
    const out = days
      .filter((d) => d.metrics.walkins !== null && d.metrics.walkins !== undefined)
      .map((d) => ({
        date_ist: d.date,
        outlet: d.outlet,
        guests: num(d.metrics.walkins),
        pax_total: num(d.metrics.walkin_guests),
        repeat_guests: num(d.metrics.repeat_guests),
        captured_at_ist: stampFor(d, ['walkins', 'walkin_guests', 'repeat_guests']),
      }))
    // The source split lives only in the workbook, so the workbook rows are kept and central wins on
    // the columns it does carry.
    const sheet = await workbookRows(tab).catch(() => [])
    const merged = unionWithWorkbook(out, sheet, TAB_COLUMNS.SysWalkinDaily)
    return merged.length ? csvResponse(merged, TAB_COLUMNS.SysWalkinDaily, 'central:walk-in-leads') : null
  }
  if (tab === 'SysFeedbackDaily') {
    const out = days
      .filter((d) => typeof d.metrics.rating === 'number')
      .map((d) => ({
        date_ist: d.date,
        outlet: d.outlet,
        responses: num(d.metrics.feedback_responses),
        avg_rating: d.metrics.rating,
        captured_at_ist: stampFor(d, ['rating', 'feedback_responses', 'avg_food', 'avg_service']),
      }))
    const sheet = await workbookRows(tab).catch(() => [])
    const merged = unionWithWorkbook(out, sheet, TAB_COLUMNS.SysFeedbackDaily)
    return merged.length ? csvResponse(merged, TAB_COLUMNS.SysFeedbackDaily, 'central:walk-in-leads') : null
  }
  if (tab === 'SysAttendanceDaily') {
    const out = days
      .filter((d) => typeof d.metrics.staff_present === 'number' || typeof d.metrics.attendance_pct === 'number')
      .map((d) => ({
        date_ist: d.date,
        outlet: d.outlet,
        staff_total: typeof d.metrics.staff_total === 'number' ? d.metrics.staff_total : '',
        present: typeof d.metrics.staff_present === 'number' ? d.metrics.staff_present : '',
        // Absent is the portal's own number or nothing. Deriving it from total minus present counted
        // half days and people still on shift as absent, and read 19 absent on a day the portal calls
        // open; a blank cell says "not closed yet" where a number would have been invented.
        absent: typeof d.metrics.staff_absent === 'number' ? d.metrics.staff_absent : '',
        late: num(d.metrics.staff_late),
        half_day: num(d.metrics.staff_half_day),
        // The portal's own counts, carried through untouched: pending suspicious clock-ins, people on
        // approved leave that day, and managers with a clock-in.
        suspicious_pending: num(d.metrics.staff_suspicious_pending),
        on_leave: num(d.metrics.staff_on_leave),
        managers_present: num(d.metrics.staff_managers_present),
        captured_at_ist: stampFor(d, ['staff_total', 'staff_present', 'staff_absent', 'staff_late', 'staff_half_day', 'staff_suspicious_pending', 'staff_on_leave', 'staff_managers_present']),
      }))
    const sheet = await workbookRows(tab).catch(() => [])
    const merged = unionWithWorkbook(out, sheet, TAB_COLUMNS.SysAttendanceDaily)
    return merged.length ? csvResponse(merged, TAB_COLUMNS.SysAttendanceDaily, 'central:geo-attendance') : null
  }
  if (tab === 'SysServiceDaily') {
    const out = days
      .filter((d) => typeof d.metrics.service_report_completion === 'number' || typeof d.metrics.reports_scheduled === 'number')
      .map((d) => ({
        date_ist: d.date,
        outlet: d.outlet,
        reports_scheduled: num(d.metrics.reports_scheduled),
        submitted: num(d.metrics.reports_submitted),
        awaiting: num(d.metrics.reports_awaiting),
        missed: num(d.metrics.reports_missed),
        completion_pct: num(d.metrics.service_report_completion),
        captured_at_ist: stampFor(d, ['reports_scheduled', 'reports_submitted', 'reports_awaiting', 'reports_missed', 'service_report_completion']),
      }))
    const sheet = await workbookRows(tab).catch(() => [])
    const merged = unionWithWorkbook(out, sheet, TAB_COLUMNS.SysServiceDaily)
    return merged.length ? csvResponse(merged, TAB_COLUMNS.SysServiceDaily, 'central:manager-dashboard') : null
  }
  return null
}

/**
 * Numbers collected per outlet, in two clearly different shapes.
 *   numbers  — distinct phones for exactly this window, from the collector's stored range. This is the
 *              only figure that may be shown as "numbers collected" and used in the ratio.
 *   captures — daily captures that carry a phone, summed over the window, used only when no stored range
 *              exists. A guest who came on two days counts twice, so this is a different quantity and must
 *              never be substituted for numbers or labelled as distinct phones.
 */
export async function rangeNumbers(from, to) {
  if (!centralConfigured()) return { numbers: {}, captures: {} }
  const url = `${base()}/rest/v1/central_range_metrics?select=outlet,metrics,fetched_at` +
    `&from_date=eq.${from}&to_date=eq.${to}&limit=500`
  const response = await fetch(url, {
    headers: { apikey: key(), authorization: `Bearer ${key()}`, accept: 'application/json' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  const numbers = {}
  if (response.ok) {
    const rows = await response.json()
    if (Array.isArray(rows)) {
      for (const row of rows) {
        const value = row.metrics?.customer_numbers_collected
        if (typeof value === 'number' && Number.isFinite(value)) numbers[row.outlet] = value
      }
    }
  }
  const captures = {}
  const daily = await readCentral(from, to)
  if (daily) {
    for (const day of merge(daily)) {
      const value = day.metrics.customer_numbers_collected
      if (typeof value === 'number' && Number.isFinite(value)) captures[day.outlet] = (captures[day.outlet] ?? 0) + value
    }
  }
  return { numbers, captures }
}

/** What the central table holds, for the diagnostics route. */
export async function centralSummary(from, to) {
  if (!centralConfigured()) return { configured: false }
  const rows = await readCentral(from, to)
  if (!rows) return { configured: true, ok: false }
  const bySystem = {}
  for (const row of rows) {
    const entry = bySystem[row.system] ?? { rows: 0, outlets: new Set(), oldest: row.fetched_at, newest: row.fetched_at }
    entry.rows += 1
    entry.outlets.add(row.outlet)
    if (Date.parse(row.fetched_at) < Date.parse(entry.oldest)) entry.oldest = row.fetched_at
    if (Date.parse(row.fetched_at) > Date.parse(entry.newest)) entry.newest = row.fetched_at
    bySystem[row.system] = entry
  }
  return {
    configured: true,
    ok: true,
    window: { from, to },
    systems: Object.fromEntries(Object.entries(bySystem).map(([name, entry]) => [name, {
      rows: entry.rows,
      outlets: [...entry.outlets].sort(),
      oldest_fetch: stampWithAge(entry.oldest),
      newest_fetch: stampWithAge(entry.newest),
    }])),
  }
}
