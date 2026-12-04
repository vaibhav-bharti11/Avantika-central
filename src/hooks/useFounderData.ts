import { useEffect, useState } from 'react'
import { fetchTab } from '../data/sheet'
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
  return state
}
