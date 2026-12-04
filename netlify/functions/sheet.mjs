import { json, sessionValid } from './_auth.mjs'

const MAIN_SHEET_ID = process.env.DASH_SHEET_ID || '1ZRZZ149rOMP97IJeBgEXgcqGEHhUu1Y61zN5GSMw9oU'

function csvCell(v) {
  const s = v === null || v === undefined ? '' : String(v)
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

// Optional private mode: a Google service account that the sheet is shared with (view only).
const TARGETS_SHEET_ID = process.env.DASH_TARGETS_SHEET_ID || '1jCStJ7x6ubiyJh9TnZvcXxWqxRu71x3pi0KCT7TkhhQ'

async function serviceAccountToken(sa) {
  const { createSign } = await import('node:crypto')
  const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const now = Math.floor(Date.now() / 1000)
  const head = b({ alg: 'RS256', typ: 'JWT' })
  const claim = b({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/spreadsheets.readonly', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3000 })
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
  if (!sessionValid(req)) return json({ error: 'unauthorized' }, 401)
  const tab = new URL(req.url).searchParams.get('tab') || ''
  if (!/^[A-Za-z0-9_]{1,40}$/.test(tab)) return json({ error: 'bad_tab' }, 400)
  try {
    // Monthly targets are read from the private targets workbook (view scope), not the main sheet.
    const useTargets = tab === 'FounderTargets' && !!process.env.DASH_TARGETS_SA_JSON
    if (useTargets || process.env.DASH_GOOGLE_SA_JSON) {
      const sa = JSON.parse(useTargets ? process.env.DASH_TARGETS_SA_JSON : process.env.DASH_GOOGLE_SA_JSON)
      const SHEET_ID = useTargets ? TARGETS_SHEET_ID : MAIN_SHEET_ID
      const token = await serviceAccountToken(sa)
      const r = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values/${encodeURIComponent(tab)}?valueRenderOption=FORMATTED_VALUE`, {
        headers: { authorization: `Bearer ${token}` },
      })
      if (!r.ok) return json({ error: 'upstream', status: r.status }, 502)
      const { values = [] } = await r.json()
      const width = Math.max(0, ...values.map((row) => row.length))
      const csv = values.map((row) => Array.from({ length: width }, (_, i) => csvCell(row[i])).map((c) => (c === '' ? '""' : c)).join(',')).join('\n')
      return new Response(csv, { headers: { 'content-type': 'text/csv; charset=utf-8', 'cache-control': 'no-store' } })
    }
    const url = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(MAIN_SHEET_ID)}/gviz/tq?tqx=out:csv&headers=1&sheet=${encodeURIComponent(tab)}`
    const r = await fetch(url, { headers: { accept: 'text/csv' } })
    const type = r.headers.get('content-type') || 'text/csv'
    if (!r.ok || type.includes('text/html')) return json({ error: 'upstream', status: r.status }, 502)
    return new Response(await r.text(), { headers: { 'content-type': 'text/csv; charset=utf-8', 'cache-control': 'no-store' } })
  } catch (e) {
    return json({ error: 'upstream_failed' }, 502)
  }
}
