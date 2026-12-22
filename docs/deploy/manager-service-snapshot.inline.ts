// manager-service-snapshot: per-type service report counts for the owner dashboard.
// Single-file version for deployment through the Supabase management API, which takes one file.
//
// The service app writes its reports straight into its own database from the browser and has no
// endpoint of its own, so the dashboard reads the counts from here instead of from the app.
//
// GET /functions/v1/manager-service-snapshot?from=YYYY-MM-DD&to=YYYY-MM-DD
//   header x-service-secret: SERVICE_SNAPSHOT_SECRET
//   401 without the right secret, 400 on a bad range, 503 when the function is not configured.
//
// Counts only: no manager names, no free text from a report, nothing that identifies a person.

const TYPES = ['opening', 'closing', 'briefing', 'incident']

// The database's own outlet ids -> the dashboard's outlet names. An outlet the dashboard does not
// know is returned under its raw id in `unmapped` rather than being folded into another outlet.
const OUTLETS = {
  'kampai': 'Kampai',
  'embassy-elan': 'Embassy Elan',
  'embassy-vasant': 'Embassy Vasant Kunj',
  'basque': 'Basque',
}

const reply = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })

const validDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v || '') && Number.isFinite(Date.parse(`${v}T00:00:00Z`))

const addDays = (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10)

const istToday = () => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date())

Deno.serve(async (req) => {
  const secret = Deno.env.get('SERVICE_SNAPSHOT_SECRET')
  if (!secret) return reply({ error: 'Not configured' }, 503)
  if ((req.headers.get('x-service-secret') || '') !== secret) return reply({ error: 'Authorization required' }, 401)

  const params = new URL(req.url).searchParams
  const to = params.get('to') || istToday()
  const from = params.get('from') || addDays(to, -13)
  if (!validDate(from) || !validDate(to) || to < from) return reply({ error: 'from and to must be YYYY-MM-DD, to not before from' }, 400)
  if (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`) > 400 * 864e5) {
    return reply({ error: 'Range is longer than 400 days' }, 400)
  }

  const url = Deno.env.get('SUPABASE_URL')
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !key) return reply({ error: 'Not configured' }, 503)

  const query = new URLSearchParams({
    select: 'restaurant_id,type,business_date',
    business_date: `gte.${from}`,
    'business_date.lte': to,
    limit: '10000',
  })
  const response = await fetch(`${url}/rest/v1/reports?${query}`, {
    headers: { apikey: key, authorization: `Bearer ${key}`, accept: 'application/json' },
  })
  if (!response.ok) return reply({ error: `Read failed: HTTP ${response.status}` }, 502)
  const rows = await response.json()

  const days = new Map()   // date|outlet -> { counts }
  const byType = new Map() // outlet|type -> filed
  const unmapped = new Set()
  let untyped = 0

  const slot = (date, outlet) => {
    const k = `${date}|${outlet}`
    let s = days.get(k)
    if (!s) {
      s = { date, outlet, filed: 0, by_type: {} }
      for (const t of TYPES) s.by_type[t] = 0
      days.set(k, s)
    }
    return s
  }

  for (const row of rows) {
    const date = String(row.business_date || '').slice(0, 10)
    const outlet = OUTLETS[row.restaurant_id]
    if (!validDate(date)) continue
    if (!outlet) { unmapped.add(String(row.restaurant_id || '')); continue }
    const type = String(row.type || '').toLowerCase()
    const s = slot(date, outlet)
    s.filed += 1
    if (TYPES.includes(type)) {
      s.by_type[type] += 1
      const k = `${outlet}|${type}`
      byType.set(k, (byType.get(k) ?? 0) + 1)
    } else {
      untyped += 1
    }
  }

  const totals = []
  for (const outlet of Object.values(OUTLETS)) {
    const t = { outlet, filed: 0, by_type: {} }
    for (const type of TYPES) {
      t.by_type[type] = byType.get(`${outlet}|${type}`) ?? 0
      t.filed += t.by_type[type]
    }
    totals.push(t)
  }

  // The same figures in the central contract's own keys, so the collector can ingest this endpoint and
  // SysServiceDaily stops being a workbook read. One slot per type per day; a day is only missed once
  // it has closed, and today's shortfall is awaiting rather than missed.
  const today = istToday()
  const contractDays = [...days.values()]
    .sort((a, b) => (a.date === b.date ? a.outlet.localeCompare(b.outlet) : a.date.localeCompare(b.date)))
    .map((d) => {
      const scheduled = TYPES.length
      const closed = d.date < today
      const submitted = d.filed
      const missed = closed ? Math.max(0, scheduled - submitted) : null
      const awaiting = closed ? 0 : Math.max(0, scheduled - submitted)
      return {
        date: d.date,
        outlet: d.outlet,
        metrics: {
          reports_scheduled: scheduled,
          reports_submitted: submitted,
          reports_missed: missed,
          reports_awaiting: awaiting,
          service_report_completion: scheduled ? Math.round((1000 * submitted) / scheduled) / 10 : null,
        },
        by_type: d.by_type,
      }
    })

  return reply({
    system: 'manager-dashboard',
    contract: 1,
    from,
    to,
    generated_at: new Date().toISOString(),
    types: TYPES,
    days: contractDays,
    totals,
    untyped,
    unmapped: [...unmapped],
  })
})
