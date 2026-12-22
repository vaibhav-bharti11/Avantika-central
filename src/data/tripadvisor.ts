/**
 * TripAdvisor readings, from the TripAdvisorRatingsDaily tab the four-hourly ratings batch fills.
 *
 * Three different nothings, kept apart because they mean different things:
 *
 *   no row for the outlet   there is no TripAdvisor listing for that restaurant at all
 *   a row with no rating    the listing exists and has a review count, but shows no score yet
 *   a row with a rating     the real figure, with its count and its city ranking
 *
 * Only the outlets the dashboard tracks are kept; a listing for any other business is not folded in.
 */
import type { OutletKey } from './feeds'
import type { SheetRow } from './sheet'

/**
 * A row with no url, no count and no rating is the app's explicit "there is no listing" marker. A row
 * that is simply absent is a listing we have not read, which is not the same statement.
 */
export const isNoListingMarker = (r: TripAdvisorReading): boolean => !r.url && r.count === null && r.rating === null

export interface TripAdvisorReading {
  business: string
  url: string
  /** Null when the listing exists but shows no score. */
  rating: number | null
  count: number | null
  /** Free text as TripAdvisor writes it, e.g. "#355 of 9,534 Restaurants". */
  ranking: string
  date: string
  captured: string
}

const OUTLET_IDS: Record<string, OutletKey> = { '457505': 'kampai', '457511': 'elan', '80706': 'vasantkunj', '150385': 'basque' }

const num = (v: string | undefined): number | null => {
  const t = (v ?? '').trim()
  return t !== '' && Number.isFinite(Number(t)) ? Number(t) : null
}

const DAY = /^\d{4}-\d{2}-\d{2}$/

export function parseTripAdvisor(rows: SheetRow[]): Partial<Record<OutletKey, TripAdvisorReading>> {
  const out: Partial<Record<OutletKey, TripAdvisorReading>> = {}
  for (const r of rows) {
    const outlet = OUTLET_IDS[(r.outlet_id ?? '').trim()]
    const date = (r.date_ist ?? '').trim()
    if (!outlet || !DAY.test(date)) continue
    const seen = out[outlet]
    if (seen && seen.date > date) continue
    const rating = num(r.rating)
    out[outlet] = {
      business: (r.business ?? '').trim(),
      url: (r.tripadvisor_url ?? '').trim(),
      rating: rating !== null && rating >= 0 && rating <= 5 ? rating : null,
      count: num(r.review_count),
      ranking: (r.ranking ?? '').trim(),
      date,
      captured: (r.captured_local ?? '').trim(),
    }
  }
  return out
}
