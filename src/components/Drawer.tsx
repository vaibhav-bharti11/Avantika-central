import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'

interface DrawerProps {
  open: boolean
  onClose: () => void
  children: ReactNode
}

export function Drawer({ open, onClose, children }: DrawerProps) {
  const ref = useRef<HTMLElement>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  // match prototype: drawer scrolls to top each time it opens
  useEffect(() => {
    if (open && ref.current) ref.current.scrollTop = 0
  }, [open, children])

  return (
    <>
      <div className={`scrim ${open ? 'open' : ''}`} onClick={onClose} />
      <aside ref={ref} className={`drawer ${open ? 'open' : ''}`} aria-hidden={!open}>
        <button className="d-close" aria-label="Close panel" onClick={onClose}>✕</button>
        <div>{children}</div>
      </aside>
    </>
  )
}
