import { json, sessionValid } from './_auth.mjs'
import { buildPayload, loadTabs } from './_leads.mjs'

const DATE = /^\d{4}-\d{2}-\d{2}$/

/**
 * GET /api/leads?from=YYYY-MM-DD&to=YYYY-MM-DD
 *
 * Aggregated lead pipeline from the lead workbook. Session-gated like /api/sheet, read live from
 * Google on each call (ten-minute cache), and it returns counts only: no guest name, phone number
 * or email address is ever sent to the browser.
 */
export default async (req) => {
  if (!sessionValid(req)) return json({ error: 'unauthorized' }, 401)
  if (req.method !== 'GET') return json({ error: 'method_not_allowed' }, 405)

  const params = new URL(req.url).searchParams
  const from = params.get('from')
  const to = params.get('to')
  if ((from && !DATE.test(from)) || (to && !DATE.test(to))) return json({ error: 'bad_range' }, 400)
  if (from && to && from > to) return json({ error: 'bad_range' }, 400)

  try {
    const rows = await loadTabs()
    // Every tab null means the workbook could not be read at all (no service account, no share).
    // buildPayload would happily return zeros, and a page of zeros reads as "no leads" rather than
    // "not connected", so say so instead.
    if (!Object.values(rows).some((r) => r)) return json({ error: 'no_source' }, 503)
    return json(buildPayload(rows, { from: from ?? undefined, to: to ?? undefined }))
  } catch {
    return json({ error: 'upstream_failed' }, 502)
  }
}
