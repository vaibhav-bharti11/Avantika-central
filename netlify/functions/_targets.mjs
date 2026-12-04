// Pure helpers for the Set target form. No network, no secrets.
export const OUTLETS = ['150385', '457505', '80706']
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
