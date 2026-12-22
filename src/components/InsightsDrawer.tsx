import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { TOPICS, useTopics } from './InsightModal'
import type { Topic } from './InsightModal'

/** Only mounted while open, so the extra sheet tabs load when the founder asks for them. */
function Cards({ onOpen }: { onOpen: (t: Topic) => void }) {
  const { headline, loading } = useTopics('all')
  if (loading) return <p className="text-sm text-[var(--ink-soft)]">Reading the sheet…</p>
  return (
    <div className="grid grid-cols-2 gap-3">
      {TOPICS.map((t) => {
        const h = headline(t.key)
        return (
          <button key={t.key} type="button" onClick={() => onOpen(t.key)} className="flex min-h-[112px] flex-col items-start justify-between rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-3 text-left hover:border-[var(--gold)]">
            <span className="text-[10px] uppercase tracking-[0.16em] text-[var(--ink-faint)]">{t.label}</span>
            <span className={`font-['Cormorant_Garamond'] font-bold tabular-nums leading-tight ${h.value === null ? 'text-base text-[var(--ink-faint)]' : `text-2xl ${h.bad ? 'text-[var(--crimson)]' : 'text-[var(--ink)]'}`}`}>{h.value ?? '—'}</span>
            <span className="text-[11px] text-[var(--ink-soft)]">{h.note}</span>
          </button>
        )
      })}
    </div>
  )
}

export function InsightsDrawer({ onOpen }: { onOpen: (t: Topic) => void }) {
  const [open, setOpen] = useState(false)
  const close = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    close.current?.focus()
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('keydown', esc)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', esc); document.body.style.overflow = '' }
  }, [open])

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label="Open key insights" aria-expanded={open} className="flex h-10 w-10 shrink-0 flex-col items-center justify-center gap-1 rounded-xl border border-[var(--line)] bg-[var(--surface)]">
        {[0, 1, 2].map((i) => <span key={i} className="h-0.5 w-4 rounded bg-[var(--ink)]" />)}
      </button>
      {open && createPortal(
        <>
          <div className="ac-backdrop fixed inset-0 z-50" onClick={() => setOpen(false)} />
          <aside role="dialog" aria-modal="true" aria-label="Key insights" className="fixed left-0 top-0 z-50 flex h-full w-[min(380px,92vw)] flex-col border-r border-[var(--line)] bg-[var(--bg)] motion-safe:animate-[ac-slide_.25s_ease-out]">
            <div className="flex items-center justify-between border-b border-[var(--line)] px-4 py-3">
              <p className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">Key insights</p>
              <button ref={close} type="button" onClick={() => setOpen(false)} aria-label="Close" className="h-10 w-10 rounded-full border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]">✕</button>
            </div>
            <div className="flex-1 overflow-y-auto p-3">
              <Cards onOpen={(t) => { setOpen(false); onOpen(t) }} />
            </div>
          </aside>
        </>,
        document.body,
      )}
    </>
  )
}
