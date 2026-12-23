import { useSyncExternalStore } from 'react'
import { NONE } from '../data/overrides'
import type { Overrides } from '../data/overrides'

const KEY = 'ac-figure-edits'

function read(): Overrides {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    return v && Array.isArray(v.edits) && v.targets ? v : NONE
  } catch {
    return NONE
  }
}

let current = read()
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export function saveOverrides(next: Overrides) {
  current = next
  try {
    if (next === NONE) localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // Storage blocked: the edits still hold until the page is closed.
  }
  emit()
}

// A second tab of the dashboard follows the first, so the two never show different figures.
if (typeof window !== 'undefined')
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY) return
    current = read()
    emit()
  })

export const useOverrides = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => current,
  )
