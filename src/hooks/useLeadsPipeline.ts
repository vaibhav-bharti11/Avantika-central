import { useEffect, useState } from 'react'

import { fetchLeads, type LeadsPayload } from '../data/leads'

interface LeadsState {
  data: LeadsPayload | null
  loading: boolean
  error: string | null
}

const POLL_MS = 5 * 60 * 1000

/** Live lead pipeline for the selected range, re-read while the dashboard is open. */
export function useLeadsPipeline(from: string, to: string): LeadsState {
  const [state, setState] = useState<LeadsState>({ data: null, loading: true, error: null })

  useEffect(() => {
    let active = true
    const load = () => {
      fetchLeads(from, to)
        .then((data) => {
          if (active) setState({ data, loading: false, error: null })
        })
        .catch((error: unknown) => {
          if (!active) return
          setState((s) => ({
            data: s.data,
            loading: false,
            error: error instanceof Error ? error.message : 'Lead data could not be loaded',
          }))
        })
    }
    load()
    const timer = window.setInterval(() => {
      if (!document.hidden) load()
    }, POLL_MS)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [from, to])

  return state
}
