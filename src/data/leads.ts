/**
 * Lead pipeline from the "boss matrix" workbook, aggregated on the server.
 * The response carries counts only: no guest names, phone numbers or email addresses.
 */

export interface LeadStageCount {
  key: string
  label: string
  count: number
}

export interface LeadFunnelStep {
  key: string
  label: string
  count: number
  drop: number | null
}

export interface LeadRawValue {
  field: string
  value: string
  stage: string
  count: number
}

export interface LeadsPayload {
  ok: true
  generatedAt: string
  source: { sheetId: string; tabs: string[] }
  range: { from: string | null; to: string | null }
  totals: { leads: number; allTime: number; undated: number; duplicatesCollapsed: number; repeatEnquiries: number; testRowsSkipped: number }
  byNature: { key: string; label: string; count: number }[]
  byDay: { date: string; count: number }[]
  stages: LeadStageCount[]
  funnel: LeadFunnelStep[]
  conversion: { converted: number; total: number; rate: number | null; contacted: number; contactedRate: number | null }
  overdue: { count: number; oldestDate: string | null; daysOverdue: number | null; openWithoutFollowUpDate: number; openWithUnreadableFollowUp: number }
  rawValues: LeadRawValue[]
  issues: string[]
}

function num(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : 0
}

function str(v: unknown): string {
  return typeof v === 'string' ? v : ''
}

/** Defensive read of the function's JSON: anything missing becomes a zero, never a guess. */
export function normaliseLeadsPayload(value: unknown): LeadsPayload | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null
  const v = value as Record<string, unknown>
  if (v.ok !== true) return null
  const arr = (x: unknown): Record<string, unknown>[] => (Array.isArray(x) ? (x as Record<string, unknown>[]) : [])
  const totals = (v.totals ?? {}) as Record<string, unknown>
  const conv = (v.conversion ?? {}) as Record<string, unknown>
  const over = (v.overdue ?? {}) as Record<string, unknown>
  const range = (v.range ?? {}) as Record<string, unknown>
  const source = (v.source ?? {}) as Record<string, unknown>
  const rate = (x: unknown): number | null => (typeof x === 'number' && Number.isFinite(x) ? x : null)
  return {
    ok: true,
    generatedAt: str(v.generatedAt),
    source: { sheetId: str(source.sheetId), tabs: arr(source.tabs).map((t) => String(t)) },
    range: { from: typeof range.from === 'string' ? range.from : null, to: typeof range.to === 'string' ? range.to : null },
    totals: {
      leads: num(totals.leads),
      allTime: num(totals.allTime),
      undated: num(totals.undated),
      duplicatesCollapsed: num(totals.duplicatesCollapsed),
      repeatEnquiries: num(totals.repeatEnquiries),
      testRowsSkipped: num(totals.testRowsSkipped),
    },
    byNature: arr(v.byNature).map((r) => ({ key: str(r.key), label: str(r.label), count: num(r.count) })),
    byDay: arr(v.byDay).map((r) => ({ date: str(r.date), count: num(r.count) })),
    stages: arr(v.stages).map((r) => ({ key: str(r.key), label: str(r.label), count: num(r.count) })),
    funnel: arr(v.funnel).map((r) => ({
      key: str(r.key),
      label: str(r.label),
      count: num(r.count),
      drop: typeof r.drop === 'number' && Number.isFinite(r.drop) ? r.drop : null,
    })),
    conversion: {
      converted: num(conv.converted),
      total: num(conv.total),
      rate: rate(conv.rate),
      contacted: num(conv.contacted),
      contactedRate: rate(conv.contactedRate),
    },
    overdue: {
      count: num(over.count),
      oldestDate: typeof over.oldestDate === 'string' ? over.oldestDate : null,
      daysOverdue: typeof over.daysOverdue === 'number' ? over.daysOverdue : null,
      openWithoutFollowUpDate: num(over.openWithoutFollowUpDate),
      openWithUnreadableFollowUp: num(over.openWithUnreadableFollowUp),
    },
    rawValues: arr(v.rawValues).map((r) => ({ field: str(r.field), value: str(r.value), stage: str(r.stage), count: num(r.count) })),
    issues: arr(v.issues).map((i) => String(i)),
  }
}

export async function fetchLeads(from: string, to: string, fetcher: typeof fetch = fetch): Promise<LeadsPayload> {
  const res = await fetcher(`/api/leads-pipeline?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, {
    cache: 'no-store',
    credentials: 'same-origin',
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(30000),
  })
  if (res.status === 401) throw new Error('Sign in required')
  if (!res.ok) throw new Error(`Lead data service returned ${res.status}`)
  const payload = normaliseLeadsPayload(await res.json())
  if (!payload) throw new Error('Lead data service returned an unexpected response')
  return payload
}
