/** Outlet targets and the competitor comparison. Only sheet values go in; a missing value stays missing. */
import { addDays, amount, isDate } from './feeds.ts'
import type { Row } from './feeds.ts'

/** Customer info and feedbacks are each expected from this share of bills. */
export const BILL_SHARE = 0.4
/** Google and Zomato ratings are expected to be above this. */
export const RATING_BAR = 4.3

export const billTarget = (bills: number | null, share = BILL_SHARE) => (bills === null ? null : Math.ceil(bills * share))

export interface Place { name: string; km: number | null; google: number | null; reviews: number | null; zomato: number | null; us?: boolean }

const best = (a: Place, b: Place) => (b.google ?? -1) - (a.google ?? -1) || (b.reviews ?? -1) - (a.reviews ?? -1)

/**
 * Seven from within 3 km and three from further out, up to 10 km, best rated first. Latest snapshot only.
 * A row at distance 0 is us: it is taken out of the competitor pool, returned as `us`, and never competes
 * for one of the ten slots, so our own card always has a row to stand on.
 */
export function topCompetitors(rows: Row[]): { us: Place | null; near: Place[]; far: Place[] } {
  const asOf = rows.reduce((a, r) => ((r.as_of ?? '') > a ? r.as_of : a), '')
  const places = rows
    .filter((r) => (r.as_of ?? '') === asOf && (r.name ?? '').trim())
    .map((r) => ({ name: r.name.trim(), km: amount(r.distance_km), google: amount(r.google_rating), reviews: amount(r.google_reviews), zomato: amount(r.zomato_rating) }))
  const usRow = places.find((p) => p.km === 0) ?? null
  const others = places.filter((p) => p !== usRow && p.km !== null)
  return {
    us: usRow ? { ...usRow, us: true } : null,
    near: others.filter((p) => p.km! <= 3).sort(best).slice(0, 7),
    far: others.filter((p) => p.km! > 3 && p.km! <= 10).sort(best).slice(0, 3),
  }
}

/** Where `us` ranks on one measure among everyone who has that measure. */
export function rankOf(us: Place, others: Place[], key: 'google' | 'reviews' | 'zomato'): { rank: number; of: number } | null {
  const mine = us[key]
  if (mine === null) return null
  const values = others.map((p) => p[key]).filter((v): v is number => v !== null)
  return values.length ? { rank: 1 + values.filter((v) => v > mine).length, of: values.length + 1 } : null
}

/** Zomato's two listings are kept apart: any channel name with "din" is dine-in, the other Zomato rows are delivery. */
export function zomatoSplit<T extends { name: string; rating: number | null; count: number }>(channels: T[]) {
  const pick = (dineIn: boolean) => {
    const of = channels.filter((c) => /zomato/i.test(c.name) && /din/i.test(c.name) === dineIn && c.rating !== null)
    const count = of.reduce((t, c) => t + c.count, 0)
    return count ? { rating: of.reduce((t, c) => t + c.rating! * c.count, 0) / count, count } : null
  }
  return { dineIn: pick(true), delivery: pick(false) }
}

export const PLATFORMS = ['District', 'Zomato', 'Swiggy', 'EazyDiner', 'Social media', 'Other'] as const
export type Platform = (typeof PLATFORMS)[number]
/**
 * Every offer lands in a group. An offer the research agent found must never disappear because its
 * platform is not one of the named ones, so anything unrecognised goes to "Other" instead of being dropped.
 */
export function platformOf(v: string | undefined): Platform | null {
  const s = (v ?? '').trim().toLowerCase()
  if (!s) return null
  if (s.startsWith('district')) return 'District'
  if (s.startsWith('zomato')) return 'Zomato'
  if (s.startsWith('swiggy')) return 'Swiggy'
  if (/eazy\s*diner/.test(s)) return 'EazyDiner'
  if (/^(social|social media|instagram|ig|facebook|fb|whatsapp|threads|\bx\b|twitter|linkedin|youtube)$/.test(s)) return 'Social media'
  return 'Other'
}

/** Offers that were running at some point in the last 30 days. A blank end date means still running. */
export function recentOffers(rows: Row[], today: string): Row[] {
  const from = addDays(today, -30)
  return rows.filter((r) => isDate(r.start_date) && r.start_date <= today && (!(r.end_date ?? '').trim() || (isDate(r.end_date) && r.end_date >= from)))
}

export const isOurOffer = (r: Row, label: string) => {
  const b = (r.brand ?? '').trim().toLowerCase()
  return b === 'us' || b === 'ours' || b === label.toLowerCase()
}

const words = (v: string | undefined) => (v ?? '').toLowerCase().split(/[;,|]/).map((s) => s.trim())

/** Review rows behind one category or keyword: tagged with it, or saying it. */
export function reviewsAbout(rows: Row[], term: string): Row[] {
  const t = term.trim().toLowerCase()
  const said = new RegExp(`\\b${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`)
  return rows.filter((r) => words(r.categories).includes(t) || words(r.keywords).includes(t) || said.test((r.text ?? '').toLowerCase()))
}
