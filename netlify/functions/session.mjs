import { clearCookie, json, sessionValid } from './_auth.mjs'

export default async (req) => {
  if (req.method === 'POST') return json({ ok: true }, 200, { 'set-cookie': clearCookie }) // sign out
  return sessionValid(req) ? json({ ok: true }) : json({ ok: false }, 401)
}
