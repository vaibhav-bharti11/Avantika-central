import { json, sessionValid } from './_auth.mjs'
import { kpiHeaderOk, sameOrigin, validateKpiTarget } from './_targets.mjs'
import { saJsonOf } from './_sa.mjs'

// KPI targets go in a tab of the same private targets workbook. The service account has no access to the main finance sheet.
const SHEET_ID = process.env.DASH_TARGETS_SHEET_ID || '1jCStJ7x6ubiyJh9TnZvcXxWqxRu71x3pi0KCT7TkhhQ'
const TAB = 'KpiTargets' // the only tab this function can touch
let lastWrite = 0

async function writeToken(sa) {
  const { createSign } = await import('node:crypto')
  const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const now = Math.floor(Date.now() / 1000)
  const head = b({ alg: 'RS256', typ: 'JWT' })
  const claim = b({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/spreadsheets', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 600 })
  const sig = createSign('RSA-SHA256').update(`${head}.${claim}`).sign(sa.private_key).toString('base64url')
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${claim}.${sig}` }),
  })
  if (!r.ok) throw new Error(`token ${r.status}`)
  return (await r.json()).access_token
}

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'method' }, 405)
  if (!sessionValid(req)) return json({ error: 'unauthorized' }, 401)
  if (!sameOrigin(req)) return json({ error: 'bad_origin' }, 403)
  if (!(req.headers.get('content-type') || '').startsWith('application/json')) return json({ error: 'bad_type' }, 415)
  const raw = process.env.DASH_TARGETS_SA_JSON
  if (!raw) return json({ error: 'not_configured' }, 501)
  let body
  try {
    const text = await req.text()
    if (text.length > 1000) return json({ error: 'too_large' }, 413)
    body = JSON.parse(text)
  } catch {
    return json({ error: 'bad_body' }, 400)
  }
  const v = validateKpiTarget(body)
  if (!v.ok) return json({ error: v.error }, 400)
  if (Date.now() - lastWrite < 3000) return json({ error: 'slow_down' }, 429)
  lastWrite = Date.now()
  try {
    const token = await writeToken(saJsonOf(raw))
    const auth = { authorization: `Bearer ${token}` }
    const base = `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values`
    const head = await fetch(`${base}/${TAB}!A1:D1`, { headers: auth })
    if (!head.ok) return json({ error: head.status === 400 ? 'no_tab' : 'upstream', status: head.status }, 502)
    if (!kpiHeaderOk((await head.json()).values)) return json({ error: 'unexpected_layout' }, 409)
    const r = await fetch(`${base}/${TAB}!A:D:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, {
      method: 'POST',
      headers: { ...auth, 'content-type': 'application/json' },
      body: JSON.stringify({ values: [v.row] }),
    })
    if (!r.ok) return json({ error: 'upstream', status: r.status }, 502)
    const [outlet_id, kpi, value, set_at] = v.row
    return json({ ok: true, row: { outlet_id, kpi, value, set_at } })
  } catch {
    return json({ error: 'upstream_failed' }, 502)
  }
}
