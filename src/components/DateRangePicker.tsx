import { useState, useRef, useEffect } from 'react'
import type { DateRangePreset } from '../data/types'

interface DateRangePickerProps {
  value: DateRangePreset
  onChange: (preset: DateRangePreset) => void
}

const PRIMARY_PRESETS: { key: DateRangePreset; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: '7d', label: '7D' },
  { key: '30d', label: '30D' },
  { key: 'this_month', label: 'This Month' },
]

const SECONDARY_PRESETS: { key: DateRangePreset; label: string }[] = [
  { key: 'yesterday', label: 'Yesterday' },
  { key: '14d', label: '14 Days' },
  { key: 'prev_month', label: 'Prev Month' },
  { key: '90d', label: '3 Months (90D)' },
]

export function DateRangePicker({ value, onChange }: DateRangePickerProps) {
  const [open, setOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const isSecondaryActive = SECONDARY_PRESETS.some((p) => p.key === value)
  const activeSecondaryLabel = SECONDARY_PRESETS.find((p) => p.key === value)?.label

  return (
    <div className="relative inline-flex items-center rounded-full border border-[var(--line)] bg-[var(--surface)] p-1 shadow-xs">
      {/* Primary Quick Pills */}
      {PRIMARY_PRESETS.map((p) => {
        const isActive = value === p.key
        return (
          <button
            key={p.key}
            type="button"
            onClick={() => onChange(p.key)}
            className={`rounded-full px-3 py-1 text-xs font-semibold tracking-wide transition-all duration-200 ${
              isActive
                ? 'bg-[#ad8143] text-white shadow-xs'
                : 'text-[var(--ink-soft)] hover:text-[var(--ink)] hover:bg-[var(--bg-soft)]'
            }`}
          >
            {p.label}
          </button>
        )
      })}

      {/* Dropdown for Extended Ranges */}
      <div className="relative" ref={menuRef}>
        <button
          type="button"
          onClick={() => setOpen(!open)}
          className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium tracking-wide transition-all duration-200 ${
            isSecondaryActive
              ? 'bg-[#ad8143] text-white shadow-xs font-semibold'
              : 'text-[var(--ink-soft)] hover:text-[var(--ink)] hover:bg-[var(--bg-soft)]'
          }`}
          aria-expanded={open}
        >
          <span>{isSecondaryActive ? activeSecondaryLabel : 'More'}</span>
          <svg
            className={`w-3 h-3 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        {open && (
          <div className="absolute right-0 mt-2 w-48 origin-top-right rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-1.5 shadow-xl z-50 animate-in fade-in zoom-in-95 duration-150 backdrop-blur-md">
            <div className="px-2.5 py-1 text-[9.5px] uppercase tracking-[0.2em] font-semibold text-[var(--ink-faint)]">
              Extended Ranges
            </div>
            {SECONDARY_PRESETS.map((p) => {
              const isSelected = value === p.key
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => {
                    onChange(p.key)
                    setOpen(false)
                  }}
                  className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-xs transition-colors ${
                    isSelected
                      ? 'bg-[#ad8143]/15 text-[#ad8143] font-semibold'
                      : 'text-[var(--ink-soft)] hover:text-[var(--ink)] hover:bg-[var(--bg-soft)]'
                  }`}
                >
                  <span>{p.label}</span>
                  {isSelected && <span className="text-[#ad8143] font-bold">✓</span>}
                </button>
              )}
            )}
          </div>
        )}
      </div>
    </div>
  )
}
