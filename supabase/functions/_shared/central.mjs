// The central snapshot contract, v1. Shared by the collector and its tests; no runtime dependency.
// docs/central-snapshot-contract.md is the authoritative description.

export const CONTRACT_VERSION = 1

export const METRIC_KEYS = Object.freeze([
  'attendance_pct', 'staff_present', 'walkins', 'reservations', 'sales', 'rating', 'service_report_completion',
  'walkin_guests', 'repeat_guests', 'feedback_responses', 'customer_numbers_collected', 'customers_named',
  'loyalty_members_total', 'loyalty_members_new', 'loyalty_points_issued', 'loyalty_points_redeemed',
  'loyalty_redemptions', 'loyalty_repeat_visits', 'avg_food', 'avg_service',
  'staff_total', 'staff_absent', 'staff_late', 'staff_half_day', 'staff_missing_clock_out',
  'reports_scheduled', 'reports_submitted', 'reports_missed', 'reports_awaiting',
])

export const OUTLETS = Object.freeze([
  'Kampai', 'Basque', 'Embassy Elan', 'Embassy Vasant Kunj', 'Embassy Restaurant', 'Embassy Catering',
])

/**
 * An app may publish its own outlet identifiers. Map them explicitly to the dashboard's outlet
 * names; never fold one outlet into another. Geo's organisation table also holds ARCLANE, DIGITAL
 * and a QA roster org - those exist as organisations but are not dashboard outlets, so they stay
 * unmapped and are counted in `skipped` rather than guessed at.
 */
export const OUTLET_ALIASES = Object.freeze({
  'geo-attendance': Object.freeze({
    KAMPAI: 'Kampai',
    EMBASSYELAN: 'Embassy Elan',
    EMBASSY2: 'Embassy Vasant Kunj',
  }),
})

export const resolveOutlet = (system, outlet) => OUTLET_ALIASES[system]?.[outlet] ?? outlet

export const validDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value || '') && Number.isFinite(Date.parse(`${value}T00:00:00Z`))

export const addDays = (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10)

export const istToday = () => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date())

/** Every contract key, null where the app has nothing. A missing key and a zero are different things. */
export function normaliseMetrics(raw) {
  const source = raw && typeof raw === 'object' ? raw : {}
  const out = {}
  for (const key of METRIC_KEYS) {
    const value = source[key]
    out[key] = typeof value === 'number' && Number.isFinite(value) ? value : null
  }
  return out
}

/**
 * One app's response -> rows for central_daily_metrics.
 * A day whose date or outlet is not in the contract is counted in `skipped`, never guessed at.
 */
export function normaliseDays(payload, system, fetchedAt = new Date().toISOString()) {
  const days = Array.isArray(payload?.days) ? payload.days : null
  if (!days) return { ok: false, error: 'No days in the response' }
  const rows = []
  let skipped = 0
  for (const day of days) {
    const date = String(day?.date || '')
    const outlet = resolveOutlet(system, String(day?.outlet || ''))
    if (!validDate(date) || !OUTLETS.includes(outlet)) {
      skipped += 1
      continue
    }
    rows.push({ system, outlet, date, metrics: normaliseMetrics(day.metrics), fetched_at: fetchedAt })
  }
  // Window totals: the only exact range figure, since daily counts cannot be added up.
  const totals = Array.isArray(payload?.totals) ? payload.totals : []
  const rangeRows = []
  for (const total of totals) {
    const outlet = resolveOutlet(system, String(total?.outlet || ''))
    if (!OUTLETS.includes(outlet)) continue
    rangeRows.push({ system, outlet, from_date: payload.from, to_date: payload.to, metrics: normaliseMetrics(total.metrics), fetched_at: fetchedAt })
  }
  return { ok: true, rows, skipped, rangeRows }
}
