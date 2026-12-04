import { useEffect, useState } from 'react'
import { fetchTab } from '../data/sheet'
import type { SheetRow } from '../data/sheet'
import { EMPTY_FOUNDER } from '../data/founder'
import type { FounderTabs } from '../data/founder'

const TABS: [keyof FounderTabs, string][] = [
  ['purchases', 'Purchases'], ['purchaseLines', 'PurchaseLines'], ['materials', 'MaterialPurchases'],
  ['expenseCats', 'ExpenseCategories'], ['cashCats', 'CashCategorySummary'], ['suppliers', 'SupplierBalances'],
  ['stock', 'CurrentStock'], ['dayEnd', 'DayEndSummary'], ['ratings', 'GoogleRatingsDaily'], ['reviews', 'GoogleReviews'],
  ['targets', 'FounderTargets'], ['thresholds', 'FounderThresholds'],
]

type Loaded = { at: number; data: FounderTabs; failed: string[] }
let cache: Loaded | null = null
let inflight: Promise<Loaded> | null = null
const TTL = 5 * 60 * 1000

async function load() {
  const res = await Promise.all(TABS.map(([k, t]) => fetchTab(t).then((r) => [k, t, r] as const, () => [k, t, null] as const)))
  const data = { ...EMPTY_FOUNDER }
  const failed: string[] = []
  for (const [k, t, r] of res) {
    if (r) data[k] = r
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
  return { ...state, addTarget }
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
      unexpected_layout: 'The FounderTargets tab does not have the expected columns, so nothing was saved.',
    }
    return { ok: false, message: msg[body.error ?? ''] ?? 'Could not save. Nothing was changed.' }
  } catch {
    return { ok: false, message: 'Could not reach the server. Nothing was changed.' }
  }
}
