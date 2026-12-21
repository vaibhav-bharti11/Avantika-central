// Diagnostics: what the central table holds and how old it is. Session-gated; reads only.
import { json, sessionValid } from './_auth.mjs'
import { centralSummary, istDate, addDays } from './_central.mjs'

export default async (req) => {
  if (!sessionValid(req)) return json({ error: 'unauthorized' }, 401)
  const url = new URL(req.url)
  const to = url.searchParams.get('to') || istDate()
  const from = url.searchParams.get('from') || addDays(to, -29)
  return json({ checked_at: new Date().toISOString(), ...(await centralSummary(from, to)) })
}
