import { useEffect, useState } from 'react'
import { fetchLeadsCentral } from '../data/leadsCentral'
import type { LeadsSnapshot } from '../data/leadsCentral'

export type LeadsFeedState = 'loading' | 'ok' | 'not_configured' | 'error'

/** The same window is read by several cards on one screen, so one request serves them all for five minutes. */
const TTL = 5 * 60 * 1000
const cache = new Map<string, { snapshot: LeadsSnapshot | null; state: LeadsFeedState; at: number }>()

export function useLeadsCentral(from: string, to: string): { snapshot: LeadsSnapshot | null; state: LeadsFeedState } {
  const key = `${from}/${to}`
  const hit = cache.get(key)
  const [value, setValue] = useState(hit ? { snapshot: hit.snapshot, state: hit.state } : { snapshot: null, state: 'loading' as LeadsFeedState })

  useEffect(() => {
    const seen = cache.get(key)
    if (seen && Date.now() - seen.at < TTL) {
      setValue({ snapshot: seen.snapshot, state: seen.state })
      return
    }
    let alive = true
    fetchLeadsCentral(from, to).then(
      (snapshot) => {
        cache.set(key, { snapshot, state: 'ok', at: Date.now() })
        if (alive) setValue({ snapshot, state: 'ok' })
      },
      (e: unknown) => {
        // A feed that is not connected says so; one that failed keeps its last good answer, if any.
        const state: LeadsFeedState = e instanceof Error && e.message === 'not_configured' ? 'not_configured' : 'error'
        const keep = state === 'error' ? cache.get(key) ?? null : null
        cache.set(key, { snapshot: keep?.snapshot ?? null, state: keep?.snapshot ? 'ok' : state, at: Date.now() })
        if (alive) setValue({ snapshot: keep?.snapshot ?? null, state: keep?.snapshot ? 'ok' : state })
      },
    )
    return () => { alive = false }
  }, [key, from, to])

  return value
}
