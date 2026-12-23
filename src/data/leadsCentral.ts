/**
 * The walk-in-leads app's central snapshot, as the dashboard reads it through /api/leads-central.
 *
 * Every figure is a count for the window asked for, except customer_numbers_collected_running (guests
 * on file up to the end of the window). Null and zero are different: null means the app has nothing for
 * that key, 0 means it counted none. Nothing here adds daily rows into a range figure or outlet rows
 * into a company figure: the app sends totals[] per outlet and a group row for all outlets, and those
 * are the only safe figures to show.
 *
 * The app is on contract 1 in production today, so keys added in contract 2 come back missing until its
 * next deploy. A missing key reads as null, which the page shows as No data.
 */
import type { OutletFilter, OutletKey } from './feeds'

/**
 * The leads app names its outlets in its own five words. This is that vocabulary, not a copy of the
 * dashboard's alias table: a name the app does not send matches nothing, which is the honest answer.
 */
const LEAD_OUTLETS: Record<string, OutletKey> = {
  kampai: 'kampai',
  basque: 'basque',
  'embassy elan': 'elan',
  'embassy vasant kunj': 'vasantkunj',
  'embassy restaurant': 'embassy',
  'embassy catering': 'embassyC',
}
export const leadOutletKey = (name: string | undefined): OutletKey | undefined => LEAD_OUTLETS[(name ?? '').trim().toLowerCase()]

export const LEAD_KEYS = [
  'walkins', 'walkin_guests', 'reservations', 'repeat_guests', 'repeat_customers',
  'rating', 'feedback_responses', 'avg_food', 'avg_service',
  'customer_numbers_collected', 'customer_numbers_collected_running', 'customers_named',
  'loyalty_members_total', 'loyalty_members_new', 'loyalty_members_complete',
  'loyalty_points_issued', 'loyalty_points_redeemed', 'loyalty_redemptions', 'loyalty_repeat_visits',
  'source_walkin', 'source_eazydiner', 'source_district', 'source_dineout', 'source_swiggy',
  'source_zomato', 'source_calls', 'source_other', 'source_unknown',
] as const
export type LeadKey = (typeof LEAD_KEYS)[number]
export type LeadMetrics = Partial<Record<LeadKey, number | null>>

export interface LeadRow { outlet: string; /** Only on day rows; the totals and group rows carry none. */ date: string; metrics: LeadMetrics }
export interface LeadsSnapshot {
  contract: number
  from: string
  to: string
  generatedAt: string
  days: LeadRow[]
  totals: LeadRow[]
  group: LeadRow | null
}

/** The nine source buckets, in the order the check-in form offers them. They add up to that row's walkins. */
export const SOURCE_BUCKETS: { key: LeadKey; label: string }[] = [
  { key: 'source_walkin', label: 'Walk-in' },
  { key: 'source_eazydiner', label: 'EazyDiner' },
  { key: 'source_district', label: 'District' },
  { key: 'source_dineout', label: 'Dineout' },
  { key: 'source_swiggy', label: 'Swiggy' },
  { key: 'source_zomato', label: 'Zomato' },
  { key: 'source_calls', label: 'Calls' },
  { key: 'source_other', label: 'Other' },
  { key: 'source_unknown', label: 'Not recorded' },
]

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)

function metrics(v: unknown): LeadMetrics {
  const out: LeadMetrics = {}
  const src = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
  for (const k of LEAD_KEYS) out[k] = num(src[k])
  return out
}

/** Defensive read: anything missing becomes null, never a guess and never a zero. */
export function normaliseLeadsSnapshot(value: unknown): LeadsSnapshot | null {
  if (!value || typeof value !== 'object') return null
  const v = value as Record<string, unknown>
  if (v.ok !== true || !Array.isArray(v.totals)) return null
  const rows = (x: unknown): LeadRow[] =>
    (Array.isArray(x) ? x : [])
      .map((r) => (r && typeof r === 'object'
        ? { outlet: String((r as Record<string, unknown>).outlet ?? ''), date: String((r as Record<string, unknown>).date ?? ''), metrics: metrics((r as Record<string, unknown>).metrics) }
        : null))
      .filter((r): r is LeadRow => r !== null)
  const group = v.group && typeof v.group === 'object' ? rows([v.group])[0] ?? null : null
  return {
    contract: typeof v.contract === 'number' && Number.isFinite(v.contract) ? v.contract : 1,
    from: typeof v.from === 'string' ? v.from : '',
    to: typeof v.to === 'string' ? v.to : '',
    generatedAt: typeof v.generatedAt === 'string' ? v.generatedAt : '',
    days: rows(v.days),
    totals: rows(v.totals),
    group,
  }
}

export async function fetchLeadsCentral(from: string, to: string, fetcher: typeof fetch = fetch): Promise<LeadsSnapshot> {
  const res = await fetcher(`/api/leads-central?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, {
    cache: 'no-store',
    credentials: 'same-origin',
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(12000),
  })
  if (res.status === 401) throw new Error('Sign in required')
  if (res.status === 503) throw new Error('not_configured')
  if (!res.ok) throw new Error(`Lead data service returned ${res.status}`)
  const payload = normaliseLeadsSnapshot(await res.json())
  if (!payload) throw new Error('Lead data service returned an unexpected response')
  return payload
}

export const leadValue = (row: LeadRow | null | undefined, key: LeadKey): number | null => row?.metrics[key] ?? null

/**
 * A figure summed over the app's own day rows for one outlet.
 *
 * The app publishes walk-ins, guests and repeat guests per day and leaves them out of its totals
 * aggregate, so reading only the totals makes a real number look absent. Days the app did not report
 * are simply not in the list; a window with no day rows returns null, never zero.
 */
export function sumDays(snapshot: LeadsSnapshot | null, outlet: OutletFilter, key: LeadKey): number | null {
  if (!snapshot) return null
  const rows = snapshot.days.filter((d) => leadOutletKey(d.outlet) === outlet)
  const vals = rows.map((d) => d.metrics[key]).filter((v): v is number => typeof v === 'number')
  return vals.length ? vals.reduce((a, b) => a + b, 0) : null
}

/**
 * The latest value a key reaches in the window, with the date it was reached. The app's loyalty keys are
 * running totals that only appear on day rows, so the window's figure is the last day that reported one,
 * named by its date, never a sum of them and never the totals row (which is null for these keys).
 */
export function lastDayValue(snapshot: LeadsSnapshot | null, outlet: OutletFilter, key: LeadKey): { value: number; date: string } | null {
  if (!snapshot) return null
  const rows = snapshot.days
    .filter((d) => leadOutletKey(d.outlet) === outlet && typeof d.metrics[key] === 'number')
    .sort((a, b) => a.date.localeCompare(b.date))
  const last = rows[rows.length - 1]
  return last ? { value: last.metrics[key] as number, date: last.date } : null
}

/**
 * The app's own rating for the window: its day rows carry a rating and a response count, so the window's
 * rating is the response-weighted mean of the days that reported both. Null when no day reported either.
 */
export function weightedRating(snapshot: LeadsSnapshot | null, outlet: OutletFilter): number | null {
  if (!snapshot) return null
  const rows = snapshot.days.filter((d) => leadOutletKey(d.outlet) === outlet)
  let top = 0
  let bottom = 0
  for (const d of rows) {
    const r = d.metrics.rating
    const n = d.metrics.feedback_responses
    if (typeof r === 'number' && typeof n === 'number' && n > 0) {
      top += r * n
      bottom += n
    }
  }
  return bottom > 0 ? top / bottom : null
}

/** The row for one outlet, or for all of them. Never a sum of the outlet rows. */
export function leadRowFor(snapshot: LeadsSnapshot | null, outlet: OutletFilter): LeadRow | null {
  if (!snapshot) return null
  if (outlet === 'all') return snapshot.group ?? null
  return snapshot.totals.find((r) => leadOutletKey(r.outlet) === outlet) ?? null
}

/** The source split for a row, so a share can be read against the check-ins it came from. */
export function sourceSplit(row: LeadRow | null): { label: string; count: number | null }[] {
  return SOURCE_BUCKETS.map((b) => ({ label: b.label, count: leadValue(row, b.key) }))
}

export const sharePct = (part: number | null, whole: number | null): number | null =>
  part === null || whole === null || whole <= 0 ? null : (100 * part) / whole
