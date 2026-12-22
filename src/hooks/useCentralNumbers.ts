import { useEffect, useState } from 'react'
import { useSheet } from '../context/SheetContext'

/**
 * Phone numbers collected in a range, per outlet, from the central table the collector fills.
 * An empty map means the collector has not stored that exact window, so callers fall back rather
 * than adding up daily counts, which counts a returning guest once per visit.
 */
export function useCentralNumbers(from: string, to: string): Record<string, number> {
  const { fetchedAt } = useSheet()
  // The settled result remembers which window it answers. A card that changed range must not keep
  // reading the previous window's numbers while the new request is in flight.
  const [settled, setSettled] = useState<{ key: string; numbers: Record<string, number> }>({ key: '', numbers: {} })
  const key = `${from}|${to}`
  useEffect(() => {
    let alive = true
    fetch(`/api/central-range?from=${from}&to=${to}`, { cache: 'no-store', credentials: 'same-origin', signal: AbortSignal.timeout(20000) })
      .then((r) => (r.ok ? r.json() : { numbers: {} }))
      .then((body) => { if (alive) setSettled({ key, numbers: body.numbers ?? {} }) })
      .catch(() => { if (alive) setSettled({ key, numbers: {} }) })
    return () => { alive = false }
  }, [key, from, to, fetchedAt])
  return settled.key === key ? settled.numbers : {}
}
