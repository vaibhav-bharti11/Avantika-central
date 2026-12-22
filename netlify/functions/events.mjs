import { feedHandler } from './_feeds.mjs'

/**
 * The events calendar comes from the manager app's own database, not from a sheet: a manager will enter
 * the month's events there and this reads them per outlet and date.
 *
 * The manager app has not shipped that table yet, so the RPC below answers 404 and this function says
 * "not configured" rather than an empty list, which would read as a month with no events. The shape the
 * manager app has to satisfy is docs/integrations/manager-events-contract.md.
 */
const sheet = feedHandler('Events')

const mgrBase = () => (process.env.MANAGER_SUPABASE_URL || '').replace(/\/+$/, '')
const mgrKey = () => (process.env.MANAGER_SUPABASE_ANON_KEY || '')
const configured = () => !!(mgrBase() && mgrKey())

/** The manager app's own outlet ids -> the dashboard's outlet ids. */
const OUTLETS = { kampai: 'kampai', 'embassy-elan': 'elan', 'embassy-vasant': 'vasantkunj', basque: 'basque', 'embassy-catering': 'embassy-catering' }

const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
const csv = (rows, columns) => new Response(
  [columns.join(','), ...rows.map((r) => columns.map((c) => cell(r[c])).join(','))].join('\n'),
  { headers: { 'content-type': 'text/csv; charset=utf-8', 'cache-control': 'no-store', 'x-source': 'live' } },
)

const DAY = /^\d{4}-\d{2}-\d{2}$/

async function liveEvents(req) {
  if (req.method !== 'GET' || !configured()) return null
  const url = new URL(req.url)
  // The page asks for one month at a time and the calendar can be scrolled a month either way, so a
  // request without a window gets a generous one rather than nothing.
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
  const shift = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10)
  const from = url.searchParams.get('from') || shift(today, -45)
  const to = url.searchParams.get('to') || shift(today, 45)
  if (!DAY.test(from) || !DAY.test(to) || to < from) return null
  let response
  try {
    response = await fetch(`${mgrBase()}/rest/v1/rpc/central_events`, {
      method: 'POST',
      headers: {
        apikey: mgrKey(),
        authorization: `Bearer ${mgrKey()}`,
        'content-type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify({ p_from: from, p_to: to }),
      signal: AbortSignal.timeout(20000),
    })
  } catch {
    return null
  }
  // Not written yet on the manager side: no source, so the page shows No data and not an empty month.
  if (response.status === 404 || response.status === 400) {
    // Not built on the manager side yet: there is no such source, which is what 404 says. A 503 would
    // tell the page a server failed, and nothing did.
    return new Response(JSON.stringify({ error: 'not_built' }), { status: 404, headers: { 'content-type': 'application/json' } })
  }
  if (!response.ok) return null
  const rows = await response.json()
  if (!Array.isArray(rows)) return null
  const out = rows.map((r) => ({
    date: String(r.business_date ?? r.date ?? '').slice(0, 10),
    outlet_id: OUTLETS[String(r.outlet ?? '').toLowerCase()] ?? String(r.outlet ?? '').toLowerCase(),
    event_name: r.title ?? r.event_name ?? '',
    covers: r.covers ?? '',
    start_time: String(r.start_time ?? '').slice(0, 5),
    value_inr: r.value_inr ?? '',
    status: r.status ?? '',
  })).filter((r) => DAY.test(r.date))
  return csv(out, ['date', 'outlet_id', 'event_name', 'covers', 'start_time', 'value_inr', 'status'])
}

export default async (req) => (await liveEvents(req)) ?? sheet(req)
