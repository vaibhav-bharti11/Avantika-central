import { useEffect, useId } from 'react'
import type { RefObject } from 'react'

/**
 * One layer of a modal stack: while it is open the page behind it is inert, Tab stays inside it,
 * Escape closes only the topmost layer, and focus returns to whatever opened it.
 *
 * Shared by the centred dialog and the Key insights drawer so both behave the same.
 */
const layers: string[] = []

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

const setBackgroundInert = (on: boolean) => {
  const root = document.getElementById('root')
  if (!root) return
  if (on) root.setAttribute('inert', '')
  else root.removeAttribute('inert')
}

export function useDialogLayer(panel: RefObject<HTMLElement | null>, onClose: () => void, active = true) {
  const id = useId()
  const closeFn = { current: onClose }
  closeFn.current = onClose
  useEffect(() => {
    if (!active) return
    const opener = document.activeElement as HTMLElement | null
    layers.push(id)
    setBackgroundInert(true)
    document.body.style.overflow = 'hidden'
    const nodes = () => Array.from(panel.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []).filter((n) => n.offsetParent !== null)
    const first = nodes()[0]
    ;(first ?? panel.current)?.focus?.()
    // Capture phase: a select that stops propagation on Escape must still get the first Escape.
    const captureEscape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (layers[layers.length - 1] !== id) return
      const open = document.querySelector('[aria-expanded="true"][aria-haspopup="listbox"], [aria-expanded="true"][role="combobox"]')
      if (open) e.stopPropagation()
    }
    document.addEventListener('keydown', captureEscape, true)
    const keys = (e: KeyboardEvent) => {
      const top = layers[layers.length - 1] === id
      if (e.key === 'Escape') {
        if (!top) return
        // An open disclosure inside the dialog closes first: one Escape, one thing closed.
        const openDetails = panel.current?.querySelector<HTMLDetailsElement>('details[open]')
        if (openDetails) {
          e.stopPropagation()
          openDetails.open = false
          return
        }
        e.stopPropagation()
        closeFn.current()
        return
      }
      if (e.key !== 'Tab' || !top) return
      const list = nodes()
      if (!list.length) return
      const head = list[0]
      const tail = list[list.length - 1]
      const now = document.activeElement as HTMLElement | null
      if (!now || !list.includes(now)) { e.preventDefault(); head.focus(); return }
      if (e.shiftKey && now === head) { e.preventDefault(); tail.focus() }
      else if (!e.shiftKey && now === tail) { e.preventDefault(); head.focus() }
    }
    document.addEventListener('keydown', keys, true)
    return () => {
      document.removeEventListener('keydown', captureEscape, true)
      document.removeEventListener('keydown', keys, true)
      const at = layers.lastIndexOf(id)
      if (at >= 0) layers.splice(at, 1)
      if (!layers.length) { setBackgroundInert(false); document.body.style.overflow = '' }
      if (opener && document.contains(opener)) opener.focus()
    }
  }, [active, id, panel])
}
