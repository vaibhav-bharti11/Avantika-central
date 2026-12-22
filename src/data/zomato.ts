/**
 * Zomato ratings, from the ZomatoRatingsDaily tab the four-hourly ratings batch fills.
 *
 * One row per listing per day, with dining and delivery kept apart because they are two different
 * scores on the same restaurant. Only a listing that maps to one of the four outlets the dashboard
 * tracks is kept: the tab also carries Embassy Connaught Place and a delivery-only Kampai Vasant Kunj,
 * which are not those outlets and must not be folded into their figures.
 */
import type { OutletKey } from './feeds'
import type { SheetRow } from './sheet'

export interface ZomatoSide {
  /** Null when the listing has no rating for this side, so a blank is never drawn as zero. */
  rating: number | null
  count: number | null
}

export interface ZomatoReading {
  business: string
  url: string
  dining: ZomatoSide
  delivery: ZomatoSide
  date: string
  captured: string
}

const OUTLET_IDS: Record<string, OutletKey> = { '457505': 'kampai', '457511': 'elan', '80706': 'vasantkunj', '150385': 'basque' }

const num = (v: string | undefined): number | null => {
  const t = (v ?? '').trim()
  return t !== '' && Number.isFinite(Number(t)) ? Number(t) : null
}

/** A rating only counts when it comes with a count; a count of zero means nobody rated that side. */
function side(rating: string | undefined, count: string | undefined): ZomatoSide {
  const c = num(count)
  const r = num(rating)
  if (c === null || c <= 0 || r === null || r < 0 || r > 5) return { rating: null, count: c }
  return { rating: r, count: c }
}

const DAY = /^\d{4}-\d{2}-\d{2}$/

/** The newest reading per outlet. A row with no outlet id is one of the listings that is not tracked. */
export function parseZomato(rows: SheetRow[]): Partial<Record<OutletKey, ZomatoReading>> {
  const out: Partial<Record<OutletKey, ZomatoReading>> = {}
  for (const r of rows) {
    const outlet = OUTLET_IDS[(r.outlet_id ?? '').trim()]
    const date = (r.date_ist ?? '').trim()
    if (!outlet || !DAY.test(date)) continue
    const seen = out[outlet]
    if (seen && seen.date > date) continue
    out[outlet] = {
      business: (r.business ?? '').trim(),
      url: (r.zomato_url ?? '').trim(),
      dining: side(r.dining_rating, r.dining_count),
      delivery: side(r.delivery_rating, r.delivery_count),
      date,
      captured: (r.captured_local ?? '').trim(),
    }
  }
  return out
}
