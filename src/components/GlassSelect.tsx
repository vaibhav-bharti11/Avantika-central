import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

/** Frosted pill that opens a frosted list. */
export function GlassSelect<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { key: T; label: string }[]; onChange: (v: T) => void }) {
  const [open, setOpen] = useState(false)
  const [rect, setRect] = useState<{ top: number; left: number; width: number; up: boolean } | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const btn = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLUListElement>(null)
  // The list is drawn into the body, positioned from the trigger, so a dialog's own scrolling
  // container cannot clip it and the last row is always reachable.
  const place = () => {
    const r = btn.current?.getBoundingClientRect()
    if (!r) return
    const listH = Math.min(288, window.innerHeight - 24)
    const below = r.bottom + 8
    const up = below + listH > window.innerHeight - 8
    setRect({ top: up ? Math.max(8, r.top - 8 - listH) : below, left: Math.max(8, Math.min(r.left, window.innerWidth - r.width - 8)), width: Math.min(r.width, window.innerWidth - 16), up })
  }
  useEffect(() => {
    if (!open) return
    place()
    // The list is portalled outside the trigger's box, so a click on an option must not count as an
    // outside click: that closed the list before the option's own click could change the selection.
    const out = (e: MouseEvent) => {
      const target = e.target as Node
      if (box.current?.contains(target)) return
      if (list.current?.contains(target)) return
      setOpen(false)
    }
    document.addEventListener('mousedown', out)
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      document.removeEventListener('mousedown', out)
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open])
  return (
    <div className="relative min-w-0 flex-1" ref={box} onKeyDown={(e) => { if (e.key === 'Escape' && open) { e.stopPropagation(); setOpen(false) } }}>
      <button ref={btn} type="button" aria-haspopup="listbox" aria-expanded={open} aria-label={label} onClick={() => { setOpen(!open) }} className="ac-glass flex min-h-[48px] w-full items-center justify-between gap-2 rounded-2xl px-4 text-left">
        <span className="min-w-0">
          <span className="block text-[9px] uppercase tracking-[0.18em] text-[var(--ink-soft)]">{label}</span>
          <span className="block truncate text-sm font-semibold text-[var(--ink)]">{options.find((o) => o.key === value)?.label}</span>
        </span>
        <span aria-hidden className={`text-[var(--ink-soft)] transition-transform ${open ? 'rotate-180' : ''}`}>⌄</span>
      </button>
      {open && rect && createPortal(
        <ul ref={list} role="listbox" aria-label={label} style={{ position: 'fixed', top: rect.top, left: rect.left, width: rect.width }} className="ac-glass z-[60] max-h-72 overflow-y-auto overscroll-contain rounded-2xl p-1.5 shadow-2xl">
          {options.map((o) => (
            <li key={o.key} role="option" aria-selected={o.key === value}>
              <button type="button" onClick={() => { onChange(o.key); setOpen(false) }} className={`flex min-h-[40px] w-full items-center justify-between rounded-xl px-3 text-left text-sm text-[var(--ink)] hover:bg-[var(--bg-soft)] ${o.key === value ? 'font-semibold' : ''}`}>
                {o.label}{o.key === value && <span aria-hidden>✓</span>}
              </button>
            </li>
          ))}
        </ul>,
        document.body,
      )}
    </div>
  )
}
