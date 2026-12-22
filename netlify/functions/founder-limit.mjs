import { json, sessionValid } from './_auth.mjs'
import { LIMIT_HEADER, limitHeaderOk, sameOrigin, validateLimit } from './_targets.mjs'
import { saJsonOf } from './_sa.mjs'

/**
 * The Founder Desk limits (change brief v6, section 15). Each save adds one dated row to its own tab of
 * the private targets workbook; the newest row for a key is the value in force and every older row stays
 * as history. Nothing is ever rewritten in place, and the finance workbook is never touched.
 */
const SHEET_ID = process.env.DASH_TARGETS_SHEET_ID || '1jCStJ7x6ubiyJh9TnZvcXxWqxRu71x3pi0KCT7TkhhQ'
const TAB = 'FounderLimits'
let lastWrite = 0

const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
const csv = (rows) => new Response(
  [LIMIT_HEADER.join(','), ...rows.map((r) => r.map(cell).join(','))].join('\n'),
  { headers: { 'content-type': 'text/csv; charset=utf-8', 'cache-control': 'no-store' } },
)

async function token(scope) {
  const { createSign } = await import('node:crypto')
  const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const now = Math.floor(Date.now() / 1000)
  const head = b({ alg: 'RS256', typ: 'JWT' })
  const claim = b({ iss: saJsonOf(process.env.DASH_TARGETS_SA_JSON).client_email, scope, aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 600 })
  const sig = createSign('RSA-SHA256').update(`${head}.${claim}`).sign(saJsonOf(process.env.DASH_TARGETS_SA_JSON).private_key).toString('base64url')
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${claim}.${sig}` }),
  })
  if (!r.ok) throw new Error(`token ${r.status}`)
  return (await r.json()).access_token
}

const base = () => `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}`

/** The tab is created the first time a limit is saved, with its header row, and never recreated. */
async function ensureTab(bearer) {
  const meta = await fetch(`${base()}?fields=sheets.properties.title`, { headers: { authorization: `Bearer ${bearer}` } })
  if (!meta.ok) return false
  const { sheets = [] } = await meta.json()
  if (sheets.some((s) => s.properties?.title === TAB)) return true
  const made = await fetch(`${base()}:batchUpdate`, {
    method: 'POST',
    headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
    body: JSON.stringify({ requests: [{ addSheet: { properties: { title: TAB } } }] }),
  })
  if (!made.ok) return false
  const head = await fetch(`${base()}/values/${TAB}!A1:C1?valueInputOption=RAW`, {
    method: 'PUT',
    headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
    body: JSON.stringify({ values: [LIMIT_HEADER] }),
  })
  return head.ok
}

export default async (req) => {
  if (req.method !== 'GET' && req.method !== 'POST') return json({ error: 'method' }, 405)
  if (!sessionValid(req)) return json({ error: 'unauthorized' }, 401)
  const raw = process.env.DASH_TARGETS_SA_JSON
  if (!raw) return json({ error: 'not_configured' }, 501)

  if (req.method === 'GET') {
    try {
      const bearer = await token('https://www.googleapis.com/auth/spreadsheets.readonly')
      const r = await fetch(`${base()}/values/${TAB}!A:C?valueRenderOption=FORMATTED_VALUE`, { headers: { authorization: `Bearer ${bearer}` } })
      // No tab yet means nothing has been saved: an empty list, not an error and not a default.
      if (r.status === 400) return csv([])
      if (!r.ok) return json({ error: 'upstream', status: r.status }, 502)
      const { values = [] } = await r.json()
      if (!limitHeaderOk(values)) return json({ error: 'unexpected_layout' }, 409)
      return csv(values.slice(1).filter((row) => row && row.length))
    } catch {
      return json({ error: 'upstream_failed' }, 502)
    }
  }

  if (!sameOrigin(req)) return json({ error: 'bad_origin' }, 403)
  if (!(req.headers.get('content-type') || '').startsWith('application/json')) return json({ error: 'bad_type' }, 415)
  let body
  try {
    const text = await req.text()
    if (text.length > 1000) return json({ error: 'too_large' }, 413)
    body = JSON.parse(text)
  } catch {
    return json({ error: 'bad_body' }, 400)
  }
  const v = validateLimit(body)
  if (!v.ok) return json({ error: v.error }, 400)
  if (Date.now() - lastWrite < 3000) return json({ error: 'slow_down' }, 429)
  lastWrite = Date.now()
  try {
    const bearer = await token('https://www.googleapis.com/auth/spreadsheets')
    const auth = { authorization: `Bearer ${bearer}` }
    const head = await fetch(`${base()}/values/${TAB}!A1:C1`, { headers: auth })
    if (head.status === 400) {
      if (!(await ensureTab(bearer))) return json({ error: 'no_tab' }, 502)
    } else if (!head.ok) {
      return json({ error: 'upstream', status: head.status }, 502)
    } else if (!limitHeaderOk((await head.json()).values)) {
      return json({ error: 'unexpected_layout' }, 409)
    }
    const r = await fetch(`${base()}/values/${TAB}!A:C:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, {
      method: 'POST',
      headers: { ...auth, 'content-type': 'application/json' },
      body: JSON.stringify({ values: [v.row] }),
    })
    if (!r.ok) return json({ error: 'upstream', status: r.status }, 502)
    const [key, value, set_at] = v.row
    return json({ ok: true, row: { key, value, set_at } })
  } catch {
    return json({ error: 'upstream_failed' }, 502)
  }
}
