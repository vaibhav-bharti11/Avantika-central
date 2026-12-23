import { useEffect, useMemo, useState } from 'react'
import { fetchTab, parseCsv } from '../data/sheet'
import type { SheetRow } from '../data/sheet'
import { EMPTY_FOUNDER, isRemovedRow } from '../data/founder'
import { targetRows } from '../data/overrides'
import { useOverrides } from './useOverrides'
import type { FounderTabs } from '../data/founder'

const TABS: [keyof FounderTabs, string][] = [
  ['purchases', 'Purchases'], ['purchaseLines', 'PurchaseLines'], ['materials', 'MaterialPurchases'],
  ['expenseCats', 'ExpenseCategories'], ['cashCats', 'CashCategorySummary'], ['suppliers', 'SupplierBalances'],
  ['stock', 'CurrentStock'], ['dayEnd', 'DayEndSummary'], ['ratings', 'GoogleRatingsDaily'], ['zomato', 'ZomatoRatingsDaily'], ['tripadvisor', 'TripAdvisorRatingsDaily'], ['reviews', 'GoogleReviews'],
  ['targets', 'FounderTargets'], ['thresholds', 'FounderThresholds'],
]

/**
 * Limits saved from the Founder Desk live in their own tab of the private targets workbook, so reading
 * them is one small call and never a write to the finance workbook. No tab yet means nothing saved.
 */
async function loadLimits(): Promise<SheetRow[]> {
  try {
    const res = await fetch('/api/founder-limit', { cache: 'no-store', credentials: 'same-origin', signal: AbortSignal.timeout(20000) })
    if (!res.ok) return []
    return parseCsv(await res.text())
  } catch {
    return []
  }
}

type Loaded = { at: number; data: FounderTabs; failed: string[] }
let cache: Loaded | null = null
let inflight: Promise<Loaded> | null = null
const TTL = 5 * 60 * 1000

async function load() {
  const [res, limits] = await Promise.all([
    Promise.all(TABS.map(([k, t]) => fetchTab(t).then((r) => [k, t, r] as const, () => [k, t, null] as const))),
    loadLimits(),
  ])
  const data = { ...EMPTY_FOUNDER, limits }
  const failed: string[] = []
  for (const [k, t, r] of res) {
    if (r) data[k] = r.filter((row) => !isRemovedRow(row))
    else failed.push(t)
  }
  return { at: Date.now(), data, failed }
}

/** Loads the extra finance, stock, reputation and input tabs once and reuses them for 5 minutes. A missing tab is an empty list, not an error. */
export function useFounderData() {
  const [state, setState] = useState<{ data: FounderTabs; failed: string[]; loading: boolean }>(
    cache ? { data: cache.data, failed: cache.failed, loading: false } : { data: EMPTY_FOUNDER, failed: [], loading: true },
  )
  useEffect(() => {
    let alive = true
    if (cache && Date.now() - cache.at < TTL) return
    const run = (inflight ??= load().finally(() => { inflight = null }))
    void run.then((c) => {
      cache = c
      if (alive) setState({ data: c.data, failed: c.failed, loading: false })
    })
    return () => { alive = false }
  }, [])
  const addTarget = (row: SheetRow) => {
    const data = { ...state.data, targets: [...state.data.targets, row] }
    if (cache) cache = { ...cache, data }
    setState({ ...state, data })
  }
  const addLimit = (row: SheetRow) => {
    const data = { ...state.data, limits: [...state.data.limits, row] }
    if (cache) cache = { ...cache, data }
    setState({ ...state, data })
  }
  const overrides = useOverrides()
  const data = useMemo(() => ({ ...state.data, targets: [...state.data.targets, ...targetRows(overrides)] }), [state.data, overrides])
  return { ...state, data, addTarget, addLimit }
}

export type SaveResult = { ok: true; row: SheetRow } | { ok: false; message: string }

/** Posts a monthly target to the server function. The browser never holds a Google credential. */
export async function saveTarget(input: { outlet_id: string; month: string; target_net_sales: number }): Promise<SaveResult> {
  try {
    const res = await fetch('/api/target', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(input),
    })
    if (res.status === 401) {
      window.dispatchEvent(new Event('ac-auth-required'))
      return { ok: false, message: 'Your session ended. Sign in again.' }
    }
    const body = (await res.json().catch(() => ({}))) as { ok?: boolean; row?: SheetRow; error?: string }
    if (res.ok && body.ok && body.row) return { ok: true, row: body.row }
    const msg: Record<string, string> = {
      not_configured: 'Saving targets is not switched on yet. Setup is still needed.',
      amount_out_of_range: 'Enter a whole number between 10,000 and 100,000,000.',
      bad_amount: 'Enter a whole number, digits only.',
      month_out_of_range: 'Pick last month, this month, or up to 6 months ahead.',
      slow_down: 'Wait a few seconds and try again.',
      unexpected_layout: 'The targets workbook does not have the expected columns, so nothing was saved.',
    }
    return { ok: false, message: msg[body.error ?? ''] ?? 'Could not save. Nothing was changed.' }
  } catch {
    return { ok: false, message: 'Could not reach the server. Nothing was changed.' }
  }
}

/** Saves one Founder Desk limit. Append-only: the newest row for a key is the value in force. */
export async function saveLimit(input: { key: string; value: number }): Promise<SaveResult> {
  try {
    const res = await fetch('/api/founder-limit', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(input),
    })
    if (res.status === 401) {
      window.dispatchEvent(new Event('ac-auth-required'))
      return { ok: false, message: 'Your session ended. Sign in again.' }
    }
    const body = (await res.json().catch(() => ({}))) as { ok?: boolean; row?: SheetRow; error?: string }
    if (res.ok && body.ok && body.row) return { ok: true, row: body.row }
    const msg: Record<string, string> = {
      not_configured: 'Saving limits is not switched on yet. Setup is still needed.',
      bad_value: 'Enter a number, digits only.',
      value_out_of_range: 'That value is outside what this limit allows.',
      slow_down: 'Wait a few seconds and try again.',
      unexpected_layout: 'The limits tab does not have the expected columns, so nothing was saved.',
    }
    return { ok: false, message: msg[body.error ?? ''] ?? 'Could not save. Nothing was changed.' }
  } catch {
    return { ok: false, message: 'Could not reach the server. Nothing was changed.' }
  }
}
