// Pure helpers for the Set target form. No network, no secrets.
export const OUTLETS = ['150385', '457505', '80706', '457511']
export const HEADER = ['outlet_id', 'month', 'target_net_sales', 'set_at']
export const MIN_TARGET = 10000
export const MAX_TARGET = 100000000

function istMonth(now) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit' }).format(now).slice(0, 7)
}
function shiftMonth(ym, n) {
  const [y, m] = ym.split('-').map(Number)
  const d = new Date(Date.UTC(y, m - 1 + n, 1))
  return d.toISOString().slice(0, 7)
}

/** Returns { ok: true, row } or { ok: false, error }. Only plain numbers and known ids pass, so a cell can never hold a formula. */
export function validateTarget(body, now = new Date()) {
  if (!body || typeof body !== 'object') return { ok: false, error: 'bad_body' }
  const outlet = String(body.outlet_id ?? '')
  if (!OUTLETS.includes(outlet)) return { ok: false, error: 'bad_outlet' }
  const month = String(body.month ?? '')
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return { ok: false, error: 'bad_month' }
  const cur = istMonth(now)
  if (month < shiftMonth(cur, -1) || month > shiftMonth(cur, 6)) return { ok: false, error: 'month_out_of_range' }
  const raw = body.target_net_sales
  if (typeof raw !== 'number' && !(typeof raw === 'string' && /^\d{1,9}$/.test(raw))) return { ok: false, error: 'bad_amount' }
  const amount = Number(raw)
  if (!Number.isInteger(amount) || amount < MIN_TARGET || amount > MAX_TARGET) return { ok: false, error: 'amount_out_of_range' }
  const setAt = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata', dateStyle: 'short', timeStyle: 'medium' }).format(now).replace(' ', 'T') + '+05:30'
  return { ok: true, row: [outlet, month, String(amount), setAt] }
}

/** Origin must match the host the function is served from. A missing Origin is refused for POST. */
export function sameOrigin(req) {
  const origin = req.headers.get('origin')
  if (!origin) return false
  try {
    return new URL(origin).host === new URL(req.url).host
  } catch {
    return false
  }
}

export function headerOk(values) {
  const first = (values && values[0]) || []
  return HEADER.every((h, i) => String(first[i] ?? '').trim() === h)
}

// KPI targets (share of bills, rating bar) live in their own tab of the same private workbook. One row per change; the latest row for an outlet and KPI wins.
export const KPI_HEADER = ['outlet_id', 'kpi', 'value', 'set_at']
export const KPIS = {
  customer_info_pct: { min: 1, max: 100, decimals: 0 },
  feedbacks_pct: { min: 1, max: 100, decimals: 0 },
  google_rating_bar: { min: 1, max: 5, decimals: 2 },
  zomato_rating_bar: { min: 1, max: 5, decimals: 2 },
}

/** Returns { ok: true, row } or { ok: false, error }. Digits and one dot only, so a cell can never hold a formula. */
export function validateKpiTarget(body, now = new Date()) {
  if (!body || typeof body !== 'object') return { ok: false, error: 'bad_body' }
  const outlet = String(body.outlet_id ?? '')
  if (!OUTLETS.includes(outlet)) return { ok: false, error: 'bad_outlet' }
  const kpi = String(body.kpi ?? '')
  if (!Object.hasOwn(KPIS, kpi)) return { ok: false, error: 'bad_kpi' }
  const spec = KPIS[kpi]
  const raw = body.value
  const text = typeof raw === 'number' ? String(raw) : raw
  const shape = new RegExp(`^\\d{1,3}${spec.decimals ? `(\\.\\d{1,${spec.decimals}})?` : ''}$`)
  if (typeof text !== 'string' || !shape.test(text)) return { ok: false, error: 'bad_value' }
  const value = Number(text)
  if (value < spec.min || value > spec.max) return { ok: false, error: 'value_out_of_range' }
  const setAt = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata', dateStyle: 'short', timeStyle: 'medium' }).format(now).replace(' ', 'T') + '+05:30'
  return { ok: true, row: [outlet, kpi, String(value), setAt] }
}

export function kpiHeaderOk(values) {
  const first = (values && values[0]) || []
  return KPI_HEADER.every((h, i) => String(first[i] ?? '').trim() === h)
}

// Founder limits (section 15). One row per change in the same private workbook; the newest row for a
// key wins. A value is digits and at most one dot, so a cell can never hold a formula.
export const LIMIT_HEADER = ['key', 'value', 'set_at']
export const LIMITS = {
  min_apc: { min: 1, max: 100000, decimals: 0 },
  min_google_rating: { min: 1, max: 5, decimals: 2 },
  max_absent_pct: { min: 1, max: 100, decimals: 0 },
  min_service_completion_pct: { min: 1, max: 100, decimals: 0 },
  max_missed_reports_7d: { min: 0, max: 1000, decimals: 0 },
  max_empty_event_nights_7d: { min: 0, max: 31, decimals: 0 },
}

/** Returns { ok: true, row } or { ok: false, error }. */
export function validateLimit(body, now = new Date()) {
  if (!body || typeof body !== 'object') return { ok: false, error: 'bad_body' }
  const key = String(body.key ?? '')
  if (!Object.hasOwn(LIMITS, key)) return { ok: false, error: 'bad_key' }
  const spec = LIMITS[key]
  const raw = body.value
  const text = typeof raw === 'number' ? String(raw) : raw
  const shape = new RegExp(`^\\d{1,6}${spec.decimals ? `(\\.\\d{1,${spec.decimals}})?` : ''}$`)
  if (typeof text !== 'string' || !shape.test(text)) return { ok: false, error: 'bad_value' }
  const value = Number(text)
  if (!Number.isFinite(value) || value < spec.min || value > spec.max) return { ok: false, error: 'value_out_of_range' }
  const setAt = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata', dateStyle: 'short', timeStyle: 'medium' }).format(now).replace(' ', 'T') + '+05:30'
  return { ok: true, row: [key, String(value), setAt] }
}

export function limitHeaderOk(values) {
  const first = (values && values[0]) || []
  return LIMIT_HEADER.every((h, i) => String(first[i] ?? '').trim() === h)
}
