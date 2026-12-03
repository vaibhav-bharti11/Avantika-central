import { createHmac, scryptSync, timingSafeEqual, randomBytes } from 'node:crypto'

export const COOKIE = 'ac_session'
const MAX_AGE_S = 7 * 24 * 3600

function b64u(buf) {
  return Buffer.from(buf).toString('base64url')
}

function secret() {
  const s = process.env.DASH_SESSION_SECRET
  if (!s || s.length < 32) throw new Error('DASH_SESSION_SECRET is not configured')
  return s
}

/** Passcode check against DASH_PASS_SALT (hex) and DASH_PASS_HASH (hex, scrypt 64 bytes). */
export function passcodeOk(input) {
  const salt = process.env.DASH_PASS_SALT
  const hash = process.env.DASH_PASS_HASH
  if (!salt || !hash || typeof input !== 'string' || input.length === 0 || input.length > 200) return false
  const got = scryptSync(input, Buffer.from(salt, 'hex'), 64)
  const want = Buffer.from(hash, 'hex')
  return got.length === want.length && timingSafeEqual(got, want)
}

export function hashPasscode(passcode) {
  const salt = randomBytes(16)
  return { salt: salt.toString('hex'), hash: scryptSync(passcode, salt, 64).toString('hex') }
}

export function makeSession(now = Date.now()) {
  const payload = b64u(JSON.stringify({ exp: now + MAX_AGE_S * 1000 }))
  const sig = b64u(createHmac('sha256', secret()).update(payload).digest())
  return `${payload}.${sig}`
}

export function sessionValid(req, now = Date.now()) {
  const raw = (req.headers.get('cookie') || '').split(';').map((c) => c.trim()).find((c) => c.startsWith(`${COOKIE}=`))
  if (!raw) return false
  const token = raw.slice(COOKIE.length + 1)
  const [payload, sig] = token.split('.')
  if (!payload || !sig) return false
  const want = b64u(createHmac('sha256', secret()).update(payload).digest())
  const a = Buffer.from(sig)
  const b = Buffer.from(want)
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false
  try {
    return JSON.parse(Buffer.from(payload, 'base64url').toString()).exp > now
  } catch {
    return false
  }
}

export function sessionCookie(token) {
  return `${COOKIE}=${token}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${MAX_AGE_S}`
}

export const clearCookie = `${COOKIE}=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0`

export function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers },
  })
}
