import { useEffect, useState } from 'react'
import { parseCsv } from '../data/sheet'
import { useSheet } from '../context/SheetContext'
import type { Row } from '../data/feeds'

const ROUTES = {
  spend: 'marketing-spend', leads: 'leads', events: 'events',
  attendance: 'hr-attendance', roster: 'hr-roster', leaves: 'hr-leaves', payroll: 'payroll', health: 'brand-health',
  reviews: 'brand-reviews', competitors: 'competitors', offers: 'offers', reports: 'service-reports',
  snapshot: 'marketing-snapshot', googleDaily: 'google-ratings', igDaily: 'ig-profile',
} as const

export type FeedName = keyof typeof ROUTES
/** ok with no rows means the tab exists but is empty. */
export type FeedState = 'loading' | 'ok' | 'not_configured' | 'no_tab' | 'error'
export type Feeds = Record<FeedName, { rows: Row[]; state: FeedState }>

const NAMES = Object.keys(ROUTES) as FeedName[]
const blank = Object.fromEntries(NAMES.map((n) => [n, { rows: [], state: 'loading' }])) as unknown as Feeds
let cache: Feeds = blank

/** Each feed fails alone, so one missing tab never breaks a page. */
async function loadOne(name: FeedName): Promise<Feeds[FeedName]> {
  try {
    const res = await fetch(`/api/${ROUTES[name]}`, { cache: 'no-store', credentials: 'same-origin', signal: AbortSignal.timeout(30000) })
    if (res.status === 401) window.dispatchEvent(new Event('ac-auth-required'))
    if (res.status === 503) return { rows: [], state: 'not_configured' }
    if (res.status === 404) return { rows: [], state: 'no_tab' }
    if (!res.ok || !res.headers.get('content-type')?.includes('text/csv')) return { rows: [], state: 'error' }
    return { rows: parseCsv(await res.text()), state: 'ok' }
  } catch {
    return { rows: [], state: 'error' }
  }
}

/** Reloads whenever the main sheet refreshes (every 5 minutes, on focus, or "Refresh now"). */
export function useFeeds(): Feeds {
  const { fetchedAt } = useSheet()
  const [feeds, setFeeds] = useState<Feeds>(cache)
  useEffect(() => {
    let alive = true
    void Promise.all(NAMES.map(async (n) => [n, await loadOne(n)] as const)).then((all) => {
      // A failed reload keeps the last good rows.
      cache = Object.fromEntries(all.map(([n, f]) => [n, f.state === 'error' && cache[n].state === 'ok' ? cache[n] : f])) as unknown as Feeds
      if (alive) setFeeds(cache)
    })
    return () => { alive = false }
  }, [fetchedAt])
  return feeds
}
