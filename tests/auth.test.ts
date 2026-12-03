import assert from 'node:assert/strict'
import test from 'node:test'
import { hashPasscode, makeSession, passcodeOk, sessionValid } from '../netlify/functions/_auth.mjs'
import login from '../netlify/functions/login.mjs'
import sheet from '../netlify/functions/sheet.mjs'

process.env.DASH_SESSION_SECRET = 'x'.repeat(48)
const { salt, hash } = hashPasscode('correct horse')
process.env.DASH_PASS_SALT = salt
process.env.DASH_PASS_HASH = hash

const withCookie = (tok: string) => new Request('https://x.test/api/sheet?tab=FinanceDaily', { headers: { cookie: `ac_session=${tok}` } })

test('passcode check accepts only the right passcode', () => {
  assert.equal(passcodeOk('correct horse'), true)
  assert.equal(passcodeOk('wrong'), false)
  assert.equal(passcodeOk(''), false)
})

test('session cookie validates, expires and rejects tampering', () => {
  const t = makeSession(1000)
  assert.equal(sessionValid(withCookie(t), 2000), true)
  assert.equal(sessionValid(withCookie(t), 1000 + 8 * 24 * 3600 * 1000), false)
  assert.equal(sessionValid(withCookie(t.slice(0, -2) + 'AA'), 2000), false)
  assert.equal(sessionValid(new Request('https://x.test/'), 2000), false)
})

test('login sets an HttpOnly cookie only for the right passcode', async () => {
  const bad = await login(new Request('https://x.test/api/login', { method: 'POST', body: JSON.stringify({ passcode: 'nope' }) }))
  assert.equal(bad.status, 401)
  assert.equal(bad.headers.get('set-cookie'), null)
  const ok = await login(new Request('https://x.test/api/login', { method: 'POST', body: JSON.stringify({ passcode: 'correct horse' }) }))
  assert.equal(ok.status, 200)
  assert.match(ok.headers.get('set-cookie') ?? '', /HttpOnly; Secure; SameSite=Strict/)
})

test('sheet data needs a session and a sane tab name', async () => {
  assert.equal((await sheet(new Request('https://x.test/api/sheet?tab=FinanceDaily'))).status, 401)
  assert.equal((await sheet(withCookie(makeSession()).url ? new Request('https://x.test/api/sheet?tab=../x', { headers: { cookie: `ac_session=${makeSession()}` } }) : new Request('https://x.test'))).status, 400)
})
