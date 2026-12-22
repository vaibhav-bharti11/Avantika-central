import { useEffect, useId, useRef } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { SERIF } from './ui'

/**
 * Open dialogs, oldest first. Only the topmost one handles Escape, so one press closes one layer,
 * and the page behind stays inert until the last one closes.
 */
const openDialogs: string[] = []

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

function setBackgroundInert(on: boolean) {
  const root = document.getElementById('root')
  if (!root) return
  if (on) root.setAttribute('inert', '')
  else root.removeAttribute('inert')
}

/** A centred card over a frosted view of the page. */
export function Dialog({ title, sub, onClose, children }: { title: string; sub?: string; onClose: () => void; children: ReactNode }) {
  const close = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const closeFn = useRef(onClose)
  closeFn.current = onClose
  const id = useId()
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    openDialogs.push(id)
    setBackgroundInert(true)
    close.current?.focus()
    const keys = (e: KeyboardEvent) => {
      const top = openDialogs[openDialogs.length - 1] === id
      if (e.key === 'Escape') {
        // One press, one dialog: a detail inside a panel must not close its parent too.
        if (!top) return
        e.stopPropagation()
        closeFn.current()
        return
      }
      if (e.key !== 'Tab' || !top) return
      const nodes = Array.from(panel.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []).filter((n) => n.offsetParent !== null)
      if (!nodes.length) return
      const first = nodes[0]
      const last = nodes[nodes.length - 1]
      const active = document.activeElement as HTMLElement | null
      if (!active || !nodes.includes(active)) { e.preventDefault(); first.focus(); return }
      if (e.shiftKey && active === first) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', keys, true)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', keys, true)
      const at = openDialogs.lastIndexOf(id)
      if (at >= 0) openDialogs.splice(at, 1)
      if (!openDialogs.length) { setBackgroundInert(false); document.body.style.overflow = '' }
      // Focus goes back to the control that opened this dialog, not to the top of the page.
      if (opener && document.contains(opener)) opener.focus()
    }
  }, [id])

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-6">
      <div className="ac-backdrop absolute inset-0" onClick={onClose} />
      <div ref={panel} role="dialog" aria-modal="true" aria-label={title} className="relative flex max-h-full w-full max-w-2xl flex-col overflow-hidden rounded-[28px] border border-[var(--line)] bg-[var(--bg)] shadow-2xl motion-safe:animate-[ac-pop_.2s_ease-out]">
        <div className="flex items-start justify-between gap-3 border-b border-[var(--line)] px-5 py-4">
          <div>
            <h3 className={`${SERIF} text-2xl font-bold capitalize text-[var(--ink)]`}>{title}</h3>
            {sub && <p className="text-xs text-[var(--ink-soft)]">{sub}</p>}
          </div>
          <button ref={close} type="button" onClick={onClose} aria-label="Close" className="ac-glass h-11 w-11 shrink-0 rounded-2xl text-[var(--ink)]">✕</button>
        </div>
        <div className="overflow-y-auto p-4">{children}</div>
      </div>
    </div>,
    document.body,
  )
}
