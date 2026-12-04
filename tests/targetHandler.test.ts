import assert from 'node:assert/strict'
import test from 'node:test'
import { generateKeyPairSync } from 'node:crypto'

process.env.DASH_SESSION_SECRET = 'x'.repeat(40)
const { makeSession } = await import('../netlify/functions/_auth.mjs')
const handler = (await import('../netlify/functions/target.mjs')).default

const cookie = `ac_session=${makeSession()}`
const post = (body: unknown, h: Record<string, string> = {}) =>
  new Request('https://d.example/api/target', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'https://d.example', cookie, ...h },
    body: JSON.stringify(body),
  })
const good = { outlet_id: '457505', month: new Date().toISOString().slice(0, 7), target_net_sales: 2500000 }

test('refuses without session, wrong origin, wrong method', async () => {
  assert.equal((await handler(post(good, { cookie: '' }))).status, 401)
  assert.equal((await handler(post(good, { origin: 'https://evil.example' }))).status, 403)
  assert.equal((await handler(new Request('https://d.example/api/target'))).status, 405)
})

test('not configured without the write key', async () => {
  delete process.env.DASH_TARGETS_SA_JSON
  assert.equal((await handler(post(good))).status, 501)
})

test('writes one row to FounderTargets only, after checking the header', async () => {
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
  process.env.DASH_TARGETS_SA_JSON = JSON.stringify({ client_email: 'sa@x.iam.gserviceaccount.com', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }) })
  const calls: { url: string; method: string; body?: string }[] = []
  const realFetch = globalThis.fetch
  globalThis.fetch = (async (url: string, init: RequestInit = {}) => {
    calls.push({ url: String(url), method: init.method ?? 'GET', body: init.body as string })
    if (String(url).includes('oauth2')) return new Response(JSON.stringify({ access_token: 't' }))
    if (String(url).includes('A1:D1')) return new Response(JSON.stringify({ values: [['outlet_id', 'month', 'target_net_sales', 'set_at']] }))
    return new Response('{}')
  }) as typeof fetch
  try {
    const r = await handler(post(good))
    assert.equal(r.status, 200)
    const sheetCalls = calls.filter((c) => c.url.includes('sheets.googleapis'))
    assert.equal(sheetCalls.length, 2)
    assert.ok(sheetCalls.every((c) => c.url.includes('/FounderTargets!')))
    const append = sheetCalls[1]
    assert.equal(append.method, 'POST')
    assert.deepEqual(JSON.parse(append.body!).values[0].slice(0, 3), ['457505', good.month, '2500000'])
    // header mismatch: nothing appended
    calls.length = 0
    await new Promise((res) => setTimeout(res, 3100))
    globalThis.fetch = (async (url: string, init: RequestInit = {}) => {
      calls.push({ url: String(url), method: init.method ?? 'GET' })
      if (String(url).includes('oauth2')) return new Response(JSON.stringify({ access_token: 't' }))
      return new Response(JSON.stringify({ values: [['wrong']] }))
    }) as typeof fetch
    assert.equal((await handler(post(good))).status, 409)
    assert.ok(!calls.some((c) => c.method === 'POST' && c.url.includes('append')))
  } finally {
    globalThis.fetch = realFetch
  }
})
