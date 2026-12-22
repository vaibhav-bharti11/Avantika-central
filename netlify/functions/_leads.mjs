import { saJsonOf } from './_sa.mjs'
/**
 * Leads pipeline: reads the "boss matrix" lead workbook and returns aggregates only.
 *
 * Privacy rule: this module is the only place that sees guest names, phone numbers and
 * email addresses. Nothing here is returned to the browser: the payload carries counts,
 * stage names and data-quality notes, never a person, a number or an address.
 *
 * The workbook is maintained by hand and is messy on purpose:
 *  - the CRM tabs are pre-formatted with hundreds of empty rows whose Status already says
 *    "Pending to Call", so a row is only a lead when it carries a date or a phone number;
 *  - the "No Calling" tabs are the raw Meta lead exports of the same leads, so they are not
 *    counted separately (they are used only to spot leads that never reached a CRM tab);
 *  - one lead can appear on two tabs (a party enquiry later worked as a wedding, a WhatsApp
 *    lead also entered on a CRM tab), so leads are de-duplicated by phone number.
 */

export const SHEET_ID = '1GAeo80pONIJv4BswAsvRJmfmJZsRI7-NxwrrkM4iFII'

/** Tabs that hold leads the team works. Header row is 1-based. */
export const LEAD_TABS = [
  { tab: 'Table Reservation', nature: 'table', label: 'Table reservation', headerRow: 1 },
  { tab: 'Party Leads', nature: 'party', label: 'Party', headerRow: 2 },
  { tab: 'Kids Birthday Party', nature: 'kids', label: 'Kids birthday', headerRow: 1 },
  { tab: 'Wedding Leads', nature: 'wedding', label: 'Wedding', headerRow: 2 },
  { tab: 'Whatsapp Leads', nature: 'whatsapp', label: 'WhatsApp', headerRow: 1 },
]

/** Raw Meta exports. Same leads as the tabs above; read only to flag leads that never landed. */
export const RAW_TABS = [
  { tab: 'TR(No Calling)', nature: 'table' },
  { tab: 'TR(NC)', nature: 'table' },
  { tab: 'PP(No Calling)', nature: 'party' },
  { tab: 'Kids pp(No Calling)', nature: 'kids' },
  { tab: 'Occasion Leads | Raw Data (No Calling)', nature: 'wedding' },
]

export const NATURE_LABELS = {
  table: 'Table reservation',
  party: 'Party',
  kids: 'Kids birthday',
  wedding: 'Wedding',
  whatsapp: 'WhatsApp',
}

export const STAGES = [
  { key: 'not_contacted', label: 'Not contacted' },
  { key: 'no_answer', label: 'No answer' },
  { key: 'contacted', label: 'Contacted' },
  { key: 'interested', label: 'Interested' },
  { key: 'not_interested', label: 'Not interested' },
  { key: 'irrelevant', label: 'Irrelevant' },
  { key: 'converted', label: 'Converted' },
]

const STAGE_LABEL = Object.fromEntries(STAGES.map((s) => [s.key, s.label]))

/** How far along the pipeline a stage is, used only to compare two records of the same enquiry. */
const STAGE_RANK = { not_contacted: 0, no_answer: 1, contacted: 1, not_interested: 2, irrelevant: 2, interested: 3, converted: 4 }

/* ───────────── CSV ───────────── */

/** Minimal RFC4180 CSV reader that keeps short rows short (this workbook has ragged rows). */
export function parseCsvRows(text) {
  const src = String(text).replace(/^\uFEFF/, '')
  if (src.trimStart().startsWith('<')) throw new Error('Expected CSV; the tab is not readable')
  const rows = []
  let row = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if (ch === '"') {
      if (quoted && src[i + 1] === '"') {
        cell += '"'
        i++
      } else quoted = !quoted
    } else if (ch === ',' && !quoted) {
      row.push(cell)
      cell = ''
    } else if ((ch === '\n' || ch === '\r') && !quoted) {
      if (ch === '\r' && src[i + 1] === '\n') i++
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else cell += ch
  }
  row.push(cell)
  rows.push(row)
  return rows.filter((r) => r.some((c) => c.trim() !== ''))
}

/* ───────────── columns ───────────── */

const norm = (v) => String(v ?? '').replace(/\s+/g, ' ').trim().toLowerCase()

const COLUMN_ALIASES = {
  date: ['enquiry date', 'date', 'created_time'],
  name: ['name', 'full name'],
  phone: ['phone number', 'contact details', 'phone'],
  event: ['interested in', 'event type', 'event', 'what type of event are you planning?'],
  status: ['status', 'lead status'],
  quality: ['lead quality'],
  intent: ['lead intend', 'lead intent'],
  followUp: ['next followup date'],
}

function columnMap(header) {
  const cells = header.map(norm)
  const out = {}
  for (const [key, aliases] of Object.entries(COLUMN_ALIASES)) {
    const idx = cells.findIndex((c) => aliases.includes(c))
    if (idx >= 0) out[key] = idx
  }
  // Everything from the call notes onward is free text. Used only to detect a stated booking.
  out.notes = cells
    .map((c, i) => (/call summary|follow-up|follow up|final outcome/.test(c) ? i : -1))
    .filter((i) => i >= 0)
  return out
}

/* ───────────── dates ───────────── */

const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 }

function iso(y, m, d) {
  if (!(m >= 1 && m <= 12) || !(d >= 1 && d <= 31)) return null
  const dt = new Date(Date.UTC(y, m - 1, d))
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null
  return dt.toISOString().slice(0, 10)
}

/**
 * Lead date. Handles `2026-11-25T00:13:51-05:00`, `20-11-2026`, `25 November`, `2 December 2026`.
 * A day-month string with no year is read in `defaultYear`; if that lands more than a month in
 * the future it is taken as the previous year (a December lead read in January).
 */
export function parseLeadDate(value, defaultYear = new Date().getUTCFullYear()) {
  const v = String(value ?? '').trim()
  if (!v) return null
  let m = v.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ].*)?$/)
  if (m) return iso(+m[1], +m[2], +m[3])
  m = v.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/)
  if (m) return iso(+m[3], +m[2], +m[1])
  m = v.match(/^(\d{1,2})(?:st|nd|rd|th)?[\s.-]+([A-Za-z]{3,})\.?(?:[\s,]+(\d{4}))?$/)
  if (m) {
    const month = MONTHS[m[2].slice(0, 3).toLowerCase()]
    if (!month) return null
    const day = +m[1]
    if (m[3]) return iso(+m[3], month, day)
    const candidate = iso(defaultYear, month, day)
    if (!candidate) return null
    const ahead = Date.parse(candidate) - Date.parse(iso(defaultYear, 12, 31))
    return ahead > 31 * 864e5 ? iso(defaultYear - 1, month, day) : candidate
  }
  return null
}

/** Follow-up date: `02-Dec-2026`, `2nd Dec`, `11-Dec-2026`. Anything else (prose) returns null. */
export function parseFollowUpDate(value, defaultYear = new Date().getUTCFullYear()) {
  const v = String(value ?? '').trim()
  if (!v) return null
  let m = v.match(/^(\d{1,2})-([A-Za-z]{3})-(\d{4})/)
  if (m) {
    const month = MONTHS[m[2].toLowerCase()]
    return month ? iso(+m[3], month, +m[1]) : null
  }
  m = v.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (m) return iso(+m[1], +m[2], +m[3])
  m = v.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3,})/)
  if (m) {
    const month = MONTHS[m[2].slice(0, 3).toLowerCase()]
    if (!month) return null
    const candidate = iso(defaultYear, month, +m[1])
    if (!candidate) return null
    return Date.parse(candidate) < Date.parse(iso(defaultYear, 1, 1)) - 60 * 864e5 ? iso(defaultYear + 1, month, +m[1]) : candidate
  }
  return null
}

export function normalisePhone(value) {
  const digits = String(value ?? '').replace(/\D/g, '')
  if (digits.length < 10) return ''
  return digits.slice(-10)
}

/* ───────────── stages ───────────── */

const BOOKED_NOTE = /^(converted|reserved|booked|confirmed)\b/i

/** Furthest stage a single record reports, from the values the team actually types. */
export function stageFor(record) {
  const status = norm(record.status)
  const quality = norm(record.quality)
  const intent = norm(record.intent)
  const notes = (record.notes ?? []).map((n) => String(n ?? '').trim())

  if (intent === 'converted' || notes.some((n) => BOOKED_NOTE.test(n))) return 'converted'
  if (quality.includes('irrelevant') || intent === 'irrelevant') return 'irrelevant'
  if (quality.includes('not interested') || intent === 'not interested') return 'not_interested'
  if (quality.includes('interested') || intent === 'interested' || intent === 'interesed') return 'interested'
  if (status.includes("didn't pick") || status.includes('did not pick') || intent === 'did not pick') return 'no_answer'
  if (status === 'called' || intent === 'messaged' || intent === 'call back') return 'contacted'
  return 'not_contacted'
}

/**
 * Which record decides the stage when the same guest was entered twice: a stated booking wins,
 * otherwise the most recent entry is the current state.
 */
function pickRecord(group) {
  const converted = group.find((r) => stageFor(r) === 'converted')
  if (converted) return converted
  return group.reduce((a, b) => (b.date && (!a.date || b.date > a.date) ? b : a), group[0])
}

/* ───────────── extraction ───────────── */

/**
 * Rows of one lead tab to records. `headerRow` is 1-based.
 * A row is a lead when it has a date or a phone number; a name alone is not enough because
 * the sheets are pre-filled with blank rows that only carry a status.
 */
export function extractTab(tab, rows, defaultYear) {
  const header = rows[tab.headerRow - 1] ?? []
  const cols = columnMap(header)
  const out = { records: [], skipped: { empty: 0, test: 0, noContact: 0 }, headerFound: header.length > 0 && cols.name !== undefined }
  for (const row of rows.slice(tab.headerRow)) {
    const cell = (i) => (i === undefined ? '' : String(row[i] ?? '').trim())
    const name = cell(cols.name)
    const phone = normalisePhone(cell(cols.phone))
    const date = parseLeadDate(cell(cols.date), defaultYear)
    if (!name && !phone && !date) {
      out.skipped.empty++
      continue
    }
    const blob = `${name} ${cell(cols.phone)} ${cell(cols.event)}`.toLowerCase()
    if (blob.includes('test lead') || blob.includes('dummy data')) {
      out.skipped.test++
      continue
    }
    if (!name && !phone) out.skipped.noContact++
    out.records.push({
      nature: tab.nature,
      phone,
      name,
      date,
      event: cell(cols.event),
      status: cell(cols.status),
      quality: cell(cols.quality),
      intent: cell(cols.intent),
      followUpRaw: cell(cols.followUp),
      notes: (cols.notes ?? []).map((i) => cell(i)).filter(Boolean),
    })
  }
  return out
}

/* ───────────── aggregation ───────────── */

function emptyStages() {
  return Object.fromEntries(STAGES.map((s) => [s.key, 0]))
}

/**
 * One row in the sheet is one enquiry, so rows are counted as they are written. The only rows
 * removed are cross-tab copies: the same phone number entered on two tabs for the same enquiry
 * (a Meta lead copied from a "No Calling" tab into a CRM tab, or a WhatsApp enquiry also typed
 * onto a party tab). Those are kept once, on the tab the enquiry first landed on.
 */
function collapse(records) {
  const byPhone = new Map()
  records.forEach((r, i) => {
    if (!r.phone) return
    if (!byPhone.has(r.phone)) byPhone.set(r.phone, [])
    byPhone.get(r.phone).push(i)
  })
  const drop = new Set()
  const stageOverride = new Map()
  let crossTab = 0
  for (const [phone, group] of byPhone) {
    const natures = new Set(group.map((i) => records[i].nature))
    if (natures.size < 2) continue
    const earliest = group.reduce((a, b) => (records[b].date && (!records[a].date || records[b].date < records[a].date) ? b : a), group[0])
    // One enquiry, one row: the row from the tab it first landed on carries it, but a stage the
    // team recorded on the other copy (a booking, an interest) is not thrown away.
    const best = group.reduce((a, b) => (STAGE_RANK[stageFor(records[b])] > STAGE_RANK[stageFor(records[a])] ? b : a), group[0])
    stageOverride.set(phone, stageFor(records[best]))
    for (const i of group) {
      if (records[i].nature === records[earliest].nature) continue
      drop.add(i)
      crossTab++
    }
  }
  let repeats = 0
  const perTabPhone = new Map()
  records.forEach((r, i) => {
    if (drop.has(i) || !r.phone) return
    const key = `${r.nature}|${r.phone}`
    perTabPhone.set(key, (perTabPhone.get(key) ?? 0) + 1)
  })
  for (const n of perTabPhone.values()) if (n > 1) repeats += n - 1

  const leads = records
    .map((r, i) => ({ r, i }))
    .filter(({ i }) => !drop.has(i))
    .map(({ r }) => ({
      nature: r.nature,
      date: r.date,
      stage: stageOverride.get(r.phone) ?? stageFor(r),
      followUp: parseFollowUpDate(r.followUpRaw),
      followUpRaw: r.followUpRaw,
      status: r.status,
      quality: r.quality,
      intent: r.intent,
    }))
  return { leads, crossTabDuplicates: crossTab, repeatEnquiries: repeats }
}

function countBy(list, key) {
  const m = new Map()
  for (const item of list) m.set(item[key], (m.get(item[key]) ?? 0) + 1)
  return m
}

/**
 * Build the payload the dashboard renders. Counts only: no name, phone, email or note text
 * leaves this function.
 */
export function buildPayload(tabsRows, { from, to, today } = {}) {
  const todayStr = today ?? new Date().toISOString().slice(0, 10)
  const defaultYear = Number(todayStr.slice(0, 4))
  const records = []
  const tabIssues = []
  const skipped = { empty: 0, test: 0, noContact: 0 }

  for (const tab of LEAD_TABS) {
    const rows = tabsRows[tab.tab]
    if (!rows || !rows.length) {
      tabIssues.push({ tab: tab.tab, reason: 'tab could not be read' })
      continue
    }
    const res = extractTab(tab, rows, defaultYear)
    if (!res.headerFound) tabIssues.push({ tab: tab.tab, reason: 'header row not recognised' })
    records.push(...res.records)
    skipped.empty += res.skipped.empty
    skipped.test += res.skipped.test
    skipped.noContact += res.skipped.noContact
  }

  const { leads, crossTabDuplicates, repeatEnquiries } = collapse(records)
  const inRange = leads.filter((l) => l.date && (!from || l.date >= from) && (!to || l.date <= to))
  const undated = leads.filter((l) => !l.date).length
  const futureDated = leads.filter((l) => l.date && l.date > todayStr).length

  const byNature = LEAD_TABS.map((t) => ({ key: t.nature, label: t.label, count: inRange.filter((l) => l.nature === t.nature).length }))

  const days = countBy(inRange, 'date')
  const byDay = [...days.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([date, count]) => ({ date, count }))

  const stageCounts = emptyStages()
  for (const l of inRange) stageCounts[l.stage]++
  const stages = STAGES.map((s) => ({ key: s.key, label: s.label, count: stageCounts[s.key] }))

  // Funnel: every step is a subset of the one above it.
  const total = inRange.length
  const attempted = total - stageCounts.not_contacted
  const reached = attempted - stageCounts.no_answer
  const interested = stageCounts.interested + stageCounts.converted
  const converted = stageCounts.converted
  const funnel = [
    { key: 'enquired', label: 'Enquired', count: total },
    { key: 'attempted', label: 'Contact attempted', count: attempted },
    { key: 'reached', label: 'Reached the guest', count: reached },
    { key: 'interested', label: 'Interested', count: interested },
    { key: 'converted', label: 'Converted', count: converted },
  ].map((step, i, all) => ({ ...step, drop: i === 0 ? null : all[i - 1].count - step.count }))

  // Every value the team typed, with the stage it maps to. Unmapped values are still listed.
  const raw = new Map()
  for (const r of records) {
    for (const [field, value] of [['Status', r.status], ['Lead quality', r.quality], ['Lead intent', r.intent]]) {
      if (!value) continue
      const key = `${field}|${value}`
      const stage = stageFor({ status: field === 'Status' ? value : '', quality: field === 'Lead quality' ? value : '', intent: field === 'Lead intent' ? value : '', notes: [] })
      raw.set(key, { field, value, stage, count: (raw.get(key)?.count ?? 0) + 1 })
    }
  }
  const rawValues = [...raw.values()].sort((a, b) => b.count - a.count || a.field.localeCompare(b.field))

  const openStages = new Set(['not_contacted', 'no_answer', 'contacted', 'interested'])
  const open = leads.filter((l) => openStages.has(l.stage))
  const withDate = open.filter((l) => l.followUp)
  const overdueList = withDate.filter((l) => l.followUp < todayStr)
  const withoutAnyDate = open.filter((l) => !l.followUp && !String(l.followUpRaw ?? '').trim()).length
  const oldest = overdueList.reduce((min, l) => (min && min <= l.followUp ? min : l.followUp), null)
  const overdue = {
    count: overdueList.length,
    oldestDate: oldest,
    daysOverdue: oldest ? Math.round((Date.parse(todayStr) - Date.parse(oldest)) / 864e5) : null,
    openWithoutFollowUpDate: withoutAnyDate,
    openWithUnreadableFollowUp: open.length - withDate.length - withoutAnyDate,
  }

  const issues = []
  const leadsWord = (n) => `${n} lead${n === 1 ? '' : 's'}`
  if (undated) issues.push(`${leadsWord(undated)} without an enquiry date; counted in the workbook total, not in any period.`)
  if (futureDated) issues.push(`${leadsWord(futureDated)} dated after today, which reads as a typo; left out of the period counts.`)
  if (skipped.test) issues.push(`${skipped.test} test row${skipped.test === 1 ? '' : 's'} from Meta's form preview skipped.`)
  if (skipped.noContact) issues.push(`${leadsWord(skipped.noContact)} with no name and no phone number; counted as an enquiry but impossible to work.`)
  if (skipped.empty) issues.push(`${skipped.empty} blank pre-formatted row${skipped.empty === 1 ? '' : 's'} ignored (the tabs are pre-filled with empty rows that already say "Pending to Call").`)
  if (crossTabDuplicates) issues.push(`${leadsWord(crossTabDuplicates)} also entered on a second tab for the same enquiry; counted once, on the tab the enquiry first landed.`)
  if (repeatEnquiries) issues.push(`${leadsWord(repeatEnquiries)} repeat a phone number already on the same tab; each row is counted as its own enquiry.`)
  if (overdue.openWithoutFollowUpDate) issues.push(`${leadsWord(overdue.openWithoutFollowUpDate)} open with no next follow-up date in the sheet.`)
  if (overdue.openWithUnreadableFollowUp) issues.push(`${leadsWord(overdue.openWithUnreadableFollowUp)} open with a follow-up note where a date should be, so no overdue date can be read.`)
  for (const t of tabIssues) issues.push(`${t.tab}: ${t.reason}.`)

  return {
    ok: true,
    generatedAt: new Date().toISOString(),
    source: { sheetId: SHEET_ID, tabs: LEAD_TABS.map((t) => t.tab) },
    range: { from: from ?? null, to: to ?? null },
    totals: { leads: total, allTime: leads.length, undated, duplicatesCollapsed: crossTabDuplicates, repeatEnquiries, testRowsSkipped: skipped.test },
    byNature,
    byDay,
    stages,
    funnel,
    conversion: {
      converted,
      total,
      rate: total ? converted / total : null,
      contacted: attempted,
      contactedRate: attempted ? converted / attempted : null,
    },
    overdue,
    rawValues,
    issues,
  }
}

/**
 * The workbook this module reads is link-shared, and a link share is not a permission: it makes every
 * guest name, phone number and email in it readable by anyone holding the URL, and the URL is derived
 * from the id in this file, which is public. So the read goes through the same service account the
 * other feeds use, with the workbook shared to that account's email and nothing else.
 */
const LEADS_SHEET_ID = process.env.DASH_LEADS_SHEET_ID || SHEET_ID

// One token per request: five tabs would otherwise fetch five tokens on every poll.
let tokenCache = { at: 0, token: null, email: null }

async function serviceAccountToken(sa) {
  if (tokenCache.token && tokenCache.email === sa.client_email && Date.now() - tokenCache.at < 30 * 60 * 1000) return tokenCache.token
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
  const token = (await r.json()).access_token
  tokenCache = { at: Date.now(), token, email: sa.client_email }
  return token
}

/** Raw rows for one tab, as CSV text, through the service account. Null when the read is not configured. */
async function readTabCsv(tab, fetcher = fetch) {
  // This site has one service account, the targets writer. It reads any workbook shared with its
  // address, so it serves the leads workbook too; DASH_GOOGLE_SA_JSON wins if a dedicated reader is
  // ever added.
  const saJson = process.env.DASH_GOOGLE_SA_JSON || process.env.DASH_TARGETS_SA_JSON
  if (!saJson) return null
  const token = await serviceAccountToken(saJsonOf(saJson))
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${LEADS_SHEET_ID}/values/${encodeURIComponent(tab)}?valueRenderOption=FORMATTED_VALUE`
  const res = await fetcher(url, { headers: { authorization: `Bearer ${token}`, accept: 'application/json' } })
  if (!res.ok) return null
  const { values = [] } = await res.json()
  return values.map((row) => row.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')
}

/** The five tab reads, in parallel, with a short in-memory cache so a refresh loop is cheap. */
const CACHE_MS = 10 * 60 * 1000
let cache = { at: 0, rows: null }

export async function loadTabs(fetcher = fetch, { force = false } = {}) {
  if (!force && cache.rows && Date.now() - cache.at < CACHE_MS) return cache.rows
  const entries = await Promise.all(
    LEAD_TABS.map(async (t) => {
      try {
        const csv = await readTabCsv(t.tab, fetcher)
        if (!csv) return [t.tab, null]
        return [t.tab, parseCsvRows(csv)]
      } catch {
        return [t.tab, null]
      }
    }),
  )
  const rows = Object.fromEntries(entries)
  cache = { at: Date.now(), rows }
  return rows
}
