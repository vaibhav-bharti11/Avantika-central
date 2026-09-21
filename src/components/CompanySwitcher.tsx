import { useState, useRef, useEffect } from 'react'
import type { CompanyId } from '../data/types'
import { COMPANIES } from '../data/analyticsData'

export type ActiveView = 'portfolio' | 'constellation' | 'company' | 'god_view' | 'comparison'

interface CompanySwitcherProps {
  currentView: ActiveView
  currentCompanyId: CompanyId
  onSelectCompany: (id: CompanyId) => void
  onSelectView: (view: ActiveView) => void
}

export function CompanySwitcher({
  currentView,
  currentCompanyId,
  onSelectCompany,
  onSelectView,
}: CompanySwitcherProps) {
  const [open, setOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const currentLabel =
    currentView === 'portfolio' || currentView === 'constellation'
      ? 'Constellation Hub'
      : currentView === 'god_view'
      ? 'God View (Portfolio)'
      : currentView === 'comparison'
      ? 'Company Comparison'
      : COMPANIES[currentCompanyId]?.name || 'Select Company'

  return (
    <div className="relative inline-block text-left" ref={menuRef}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="inline-flex items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface)] px-4 py-1.5 text-xs font-medium text-[var(--ink)] shadow-sm hover:border-[var(--gold)] focus:outline-none focus:ring-1 focus:ring-[var(--gold)] transition-all"
        aria-expanded={open}
      >
        <span className="inline-block h-2 w-2 rounded-full bg-[#ad8143]" />
        <span className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[var(--ink)]">
          {currentLabel}
        </span>
        <svg
          className={`h-3.5 w-3.5 text-[var(--ink-soft)] transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div className="absolute left-1/2 -translate-x-1/2 mt-2 w-72 origin-top rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-2.5 shadow-2xl z-50 animate-in fade-in zoom-in-95 duration-150 backdrop-blur-md">
          <div className="px-3 py-1.5 text-[9px] font-semibold uppercase tracking-[0.24em] text-[var(--ink-faint)]">
            Primary Views
          </div>
          
          <button
            type="button"
            onClick={() => {
              onSelectView('portfolio')
              setOpen(false)
            }}
            className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs transition-colors ${
              currentView === 'portfolio'
                ? 'bg-[#ad8143]/15 text-[#ad8143] font-semibold'
                : 'hover:bg-[var(--bg-soft)] text-[var(--ink)]'
            }`}
          >
            <span className="flex items-center gap-2">
              <span>⊞</span>
              <span>Portfolio Dashboard</span>
            </span>
            <span className="text-[9.5px] uppercase font-bold text-[#ad8143]">Default</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectView('constellation')
              setOpen(false)
            }}
            className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs transition-colors ${
              currentView === 'constellation'
                ? 'bg-[#ad8143]/15 text-[#ad8143] font-semibold'
                : 'hover:bg-[var(--bg-soft)] text-[var(--ink)]'
            }`}
          >
            <span className="flex items-center gap-2">
              <span>✦</span>
              <span>Constellation Orbit</span>
            </span>
            <span className="text-[9.5px] uppercase text-[var(--ink-faint)]">Visual</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectView('god_view')
              setOpen(false)
            }}
            className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs transition-colors ${
              currentView === 'god_view'
                ? 'bg-[#ad8143]/15 text-[#ad8143] font-semibold'
                : 'hover:bg-[var(--bg-soft)] text-[var(--ink)]'
            }`}
          >
            <span className="flex items-center gap-2">
              <span>◈</span>
              <span>God View (All Outlets)</span>
            </span>
            <span className="text-[9.5px] text-[var(--gold)] font-semibold">Group</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectView('comparison')
              setOpen(false)
            }}
            className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs transition-colors ${
              currentView === 'comparison'
                ? 'bg-[#ad8143]/15 text-[#ad8143] font-semibold'
                : 'hover:bg-[var(--bg-soft)] text-[var(--ink)]'
            }`}
          >
            <span className="flex items-center gap-2">
              <span>⇄</span>
              <span>Company Comparison</span>
            </span>
            <span className="text-[9.5px] text-[var(--sage)] font-semibold">4 Brands</span>
          </button>

          <div className="my-2 border-t border-[var(--line)]" />

          <div className="px-3 py-1 text-[9px] font-semibold uppercase tracking-[0.24em] text-[var(--ink-faint)]">
            Direct Brand Workspaces
          </div>
          {(['basque', 'kampai', 'embassyR', 'embassyC'] as CompanyId[]).map((id) => {
            const comp = COMPANIES[id]
            const isSelected = currentView === 'company' && currentCompanyId === id
            const healthColor =
              comp.health >= 82
                ? 'text-[var(--sage)]'
                : comp.health < 72
                ? 'text-[var(--crimson)]'
                : 'text-[#ad8143]'

            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  onSelectCompany(id)
                  onSelectView('company')
                  setOpen(false)
                }}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-1.5 text-xs transition-colors ${
                  isSelected
                    ? 'bg-[#ad8143]/15 text-[var(--ink)] font-semibold'
                    : 'hover:bg-[var(--bg-soft)] text-[var(--ink-soft)]'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="font-['Cormorant_Garamond'] text-sm font-semibold uppercase">
                    {comp.name}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className={`text-[10.5px] font-semibold ${healthColor}`}>
                    {comp.health}
                  </span>
                  {comp.alerts > 0 && (
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--crimson)]" />
                  )}
                </div>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
