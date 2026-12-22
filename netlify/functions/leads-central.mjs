import { json, sessionValid } from './_auth.mjs'

/**
 * The walk-in-leads app's own central snapshot: the source behind Know Your Customer, in-house reviews
 * and customer info collected. Server side only, so the app's token never reaches the browser, and the
 * response carries no name, phone number, birth date or free text.
 *
 * Shape and the meaning of every key: docs/integrations/walk-in-leads-central-snapshot.md. The app is
 * still on contract 1 in production, so the reader below passes through whatever it sends and the page
 * branches on the contract number rather than assuming the newer keys exist.
 */
const base = () => (process.env.CENTRAL_LEADS_URL || 'https://walk-in-leads.antideploy.com').replace(/\/+$/, '')
const token = () => process.env.CENTRAL_LEADS_TOKEN || ''
export const leadsConfigured = () => !!token()

const DAY = /^\d{4}-\d{2}-\d{2}$/

export default async (req) => {
  if (req.method !== 'GET') return json({ error: 'method_not_allowed' }, 405)
  if (!sessionValid(req)) return json({ error: 'unauthorized' }, 401)
  if (!leadsConfigured()) return json({ error: 'not_configured' }, 503)

  const url = new URL(req.url)
  const from = (url.searchParams.get('from') || '').trim()
  const to = (url.searchParams.get('to') || '').trim()
  if (!DAY.test(from) || !DAY.test(to) || to < from) return json({ error: 'bad_range' }, 400)

  let upstream
  try {
    upstream = await fetch(`${base()}/central/snapshot?from=${from}&to=${to}`, {
      headers: { authorization: `Bearer ${token()}`, accept: 'application/json' },
      signal: AbortSignal.timeout(20000),
    })
  } catch (e) {
    // Logged with the time, so a card that says "not answering" can be traced to a cause later.
    console.error(`[leads-central] ${new Date().toISOString()} fetch failed: ${e?.name || 'error'} ${e?.message || ''}`)
    return json({ error: 'upstream_failed' }, 502)
  }
  // A 401 here is our token being stale, not the reader being signed out: say so rather than a blank.
  if (upstream.status === 401) {
    console.error(`[leads-central] ${new Date().toISOString()} upstream 401: the token the function holds was refused`)
    return json({ error: 'upstream_auth' }, 502)
  }
  if (!upstream.ok) {
    console.error(`[leads-central] ${new Date().toISOString()} upstream ${upstream.status}`)
    return json({ error: 'upstream', status: upstream.status }, 502)
  }

  let body
  try {
    body = await upstream.json()
  } catch {
    return json({ error: 'upstream_shape' }, 502)
  }
  if (!body || typeof body !== 'object' || !Array.isArray(body.totals)) return json({ error: 'upstream_shape' }, 502)

  return json({
    ok: true,
    contract: Number(body.contract) || 1,
    from: body.from ?? from,
    to: body.to ?? to,
    generatedAt: body.generated_at ?? '',
    days: Array.isArray(body.days) ? body.days : [],
    totals: body.totals,
    group: body.group ?? null,
  })
}
