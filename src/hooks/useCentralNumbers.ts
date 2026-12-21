import { useEffect, useState } from 'react'
import { useSheet } from '../context/SheetContext'

/**
 * Phone numbers collected in a range, per outlet, from the central table the collector fills.
 * An empty map means the collector has not stored that exact window, so callers fall back rather
 * than adding up daily counts, which counts a returning guest once per visit.
 */
export function useCentralNumbers(from: string, to: string): Record<string, number> {
  const { fetchedAt } = useSheet()
  const [numbers, setNumbers] = useState<Record<string, number>>({})
  useEffect(() => {
    let alive = true
    fetch(`/api/central-range?from=${from}&to=${to}`, { cache: 'no-store', credentials: 'same-origin', signal: AbortSignal.timeout(20000) })
      .then((r) => (r.ok ? r.json() : { numbers: {} }))
      .then((body) => { if (alive) setNumbers(body.numbers ?? {}) })
      .catch(() => { if (alive) setNumbers({}) })
    return () => { alive = false }
  }, [from, to, fetchedAt])
  return numbers
}
