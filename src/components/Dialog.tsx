import { useRef } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { SERIF } from './ui'
import { useDialogLayer } from '../hooks/useDialogLayer'

/** A centred card over a frosted view of the page. */
export function Dialog({ title, sub, onClose, children }: { title: string; sub?: string; onClose: () => void; children: ReactNode }) {
  const close = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  useDialogLayer(panel, onClose)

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
