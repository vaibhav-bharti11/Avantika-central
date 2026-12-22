// Shared handler for the founder-tab feeds. Server side only; same session gate and no-store caching as /api/sheet.
import { json, sessionValid } from './_auth.mjs'
import { saJsonOf } from './_sa.mjs'

const MAIN_SHEET_ID = process.env.DASH_SHEET_ID || '1ZRZZ149rOMP97IJeBgEXgcqGEHhUu1Y61zN5GSMw9oU'

/** personal: rows carry names, phone numbers or pay, so they are read only from a separate private workbook. */
export const FEEDS = {
  MarketingSpend: { columns: ['month', 'outlet_id', 'channel', 'spend_inr', 'notes'] },
  Leads: { personal: true, columns: ['date', 'outlet_id', 'source', 'name', 'phone', 'nature', 'event_date', 'stage', 'stage_updated_on', 'notes'] },
  /* One row per manager report: report is Opening, Closing, Briefing or Incident; status is filled or missed. */
  ServiceReports: { columns: ['date', 'outlet_id', 'report', 'status'] },
  Events: { columns: ['date', 'outlet_id', 'event_name', 'covers', 'start_time', 'value_inr', 'status'] },
  HRAttendance: { personal: true, columns: ['date', 'outlet_id', 'staff_name', 'role', 'clock_in', 'clock_out', 'status'] },
  HRRoster: { personal: true, columns: ['date', 'outlet_id', 'role', 'shift_start', 'shift_end', 'staff_name', 'status'] },
  HRLeaves: { personal: true, columns: ['applied_on', 'staff_name', 'outlet_id', 'from_date', 'to_date', 'type', 'status'] },
  /* Review-tool export (counts only, no guest names). group: channel | category | keyword | ticket. */
  BrandHealth: { columns: ['as_of', 'outlet_id', 'group', 'name', 'rating', 'count', 'positive', 'neutral', 'negative'] },
  /* Review text behind the Brand Health insights. No guest names. categories and keywords are ; separated. */
  BrandReviews: { columns: ['date', 'outlet_id', 'source', 'rating', 'categories', 'keywords', 'text'] },
  /* Marketing capture of the public profile figures, one row per business, latest capture first. */
  MarketingSnapshot: { columns: ['business', 'instagram_handle', 'instagram_followers', 'instagram_posts', 'google_rating', 'google_review_count', 'captured_at_ist'] },
  /* Daily Google listing readings, one row per business per day. */
  GoogleRatingsDaily: { columns: ['date_ist', 'business', 'listing_url', 'avg_rating', 'total_review_count'] },
  /* Daily Instagram profile readings, one row per account per day. */
  IGProfileDaily: { columns: ['date_ist', 'account', 'posts_count', 'followers', 'following', 'captured_local'] },
  Competitors: { columns: ['as_of', 'outlet_id', 'name', 'distance_km', 'google_rating', 'google_reviews', 'zomato_rating'] },
  /* brand is "Us" for your own offers, otherwise the competitor's name. */
  Offers: { columns: ['outlet_id', 'brand', 'platform', 'offer', 'start_date', 'end_date'] },
  PayrollMonthly: { personal: true, columns: ['month', 'outlet_id', 'gross_pay_inr'] },
}

const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
const csv = (text) => new Response(text, { headers: { 'content-type': 'text/csv; charset=utf-8', 'cache-control': 'no-store' } })

function hasColumns(headerLine, columns) {
  const names = headerLine.split(',').map((h) => h.trim().replace(/^"|"$/g, '').trim())
  return columns.every((c) => names.includes(c))
}

async function accessToken(sa) {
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

// Petpooja finance only: these feeds have no workbook home once the sheet is finance-only.
const SHEET_ONLY_FINANCE = (process.env.DASH_SHEET_ONLY_FINANCE || 'off') === 'on'

export function feedHandler(tab) {
  const feed = FEEDS[tab]
  return async (req) => {
    if (req.method !== 'GET') return json({ error: 'method_not_allowed' }, 405)
    if (!sessionValid(req)) return json({ error: 'unauthorized' }, 401)
    if (SHEET_ONLY_FINANCE) return json({ error: 'not_configured' }, 503)
    try {
      const saJson = process.env.DASH_GOOGLE_SA_JSON
      const peopleSheet = process.env.DASH_PEOPLE_SHEET_ID
      if (feed.personal && (!saJson || !peopleSheet || peopleSheet === MAIN_SHEET_ID)) return json({ error: 'not_configured' }, 503)
      const sheetId = feed.personal ? peopleSheet : MAIN_SHEET_ID
      if (saJson) {
        const token = await accessToken(saJsonOf(saJson))
        const r = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/${tab}?valueRenderOption=FORMATTED_VALUE`, {
          headers: { authorization: `Bearer ${token}` },
        })
        if (r.status === 400) return json({ error: 'no_tab' }, 404)
        if (!r.ok) return json({ error: 'upstream', status: r.status }, 502)
        const { values = [] } = await r.json()
        const width = values[0]?.length ?? 0
        const text = values.map((row) => Array.from({ length: width }, (_, i) => cell(row[i])).join(',')).join('\n')
        if (!hasColumns(text.split('\n')[0] ?? '', feed.columns)) return json({ error: 'no_tab' }, 404)
        return csv(text)
      }
      const r = await fetch(`https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv&headers=1&sheet=${tab}`, { headers: { accept: 'text/csv' } })
      if (!r.ok || (r.headers.get('content-type') || '').includes('text/html')) return json({ error: 'upstream', status: r.status }, 502)
      const text = await r.text()
      // Google answers a missing tab with the first tab, so the columns decide whether this is the right one.
      if (!hasColumns(text.split(/\r?\n/)[0] ?? '', feed.columns)) return json({ error: 'no_tab' }, 404)
      return csv(text)
    } catch {
      return json({ error: 'upstream_failed' }, 502)
    }
  }
}
