import { json, makeSession, passcodeOk, sessionCookie } from './_auth.mjs'

// Slow, per-instance throttle on failures. Serverless instances are short lived, so this only slows bursts.
const fails = new Map()

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405)
  const ip = req.headers.get('x-nf-client-connection-ip') || req.headers.get('x-forwarded-for') || 'unknown'
  const f = fails.get(ip) || { n: 0, until: 0 }
  if (f.until > Date.now()) return json({ error: 'too_many_attempts' }, 429, { 'retry-after': '60' })
  let body
  try {
    body = await req.json()
  } catch {
    return json({ error: 'bad_request' }, 400)
  }
  if (!passcodeOk(body?.passcode)) {
    f.n += 1
    if (f.n >= 5) {
      f.until = Date.now() + 60_000
      f.n = 0
    }
    fails.set(ip, f)
    await new Promise((r) => setTimeout(r, 600))
    return json({ error: 'wrong_passcode' }, 401)
  }
  fails.delete(ip)
  return json({ ok: true }, 200, { 'set-cookie': sessionCookie(makeSession()) })
}
