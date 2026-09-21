import { fmtL } from '../data/seed'
import type { GroupSummary } from '../data/seed'

export function TopKpiCards({ group }: { group: GroupSummary }) {
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-4 pb-2">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        {/* Card 1: Revenue Today */}
        <div className="rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-4 shadow-sm relative overflow-hidden flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--sage-soft)]/60 text-[var(--sage)] font-bold text-lg">
                ₹
              </div>
              <div>
                <div className="text-[9.5px] uppercase tracking-[0.2em] font-medium text-[var(--ink-faint)]">
                  Revenue Today
                </div>
                <div className="font-['Cormorant_Garamond'] text-3xl font-bold text-[var(--ink)] leading-tight">
                  {fmtL(group.revToday)}
                </div>
              </div>
            </div>
            <span className="text-xs text-[var(--ink-faint)] cursor-pointer">•••</span>
          </div>

          <div className="flex items-center justify-between mt-3">
            <span className="text-[11px] font-medium text-[var(--sage)]">
              ▲ +7.2% vs last week
            </span>
            {/* Green upward sparkline curve */}
            <svg className="w-16 h-6 overflow-visible" viewBox="0 0 60 20">
              <path
                d="M 0 16 Q 15 14, 25 10 T 45 6 T 60 2"
                fill="none"
                stroke="var(--sage)"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>

        {/* Card 2: Revenue MTD */}
        <div className="rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-4 shadow-sm relative overflow-hidden flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--gold-soft)]/50 text-[var(--gold)]">
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M4 19h4V9H4v10zm6 0h4V5h-4v14zm6 0h4v-7h-4v7z" />
                </svg>
              </div>
              <div>
                <div className="text-[9.5px] uppercase tracking-[0.2em] font-medium text-[var(--ink-faint)]">
                  Revenue MTD
                </div>
                <div className="font-['Cormorant_Garamond'] text-3xl font-bold text-[var(--ink)] leading-tight">
                  {fmtL(group.revMTD)}
                </div>
              </div>
            </div>
            <span className="text-xs text-[var(--ink-faint)] cursor-pointer">•••</span>
          </div>

          <div className="mt-3 space-y-1.5">
            <div className="flex justify-end text-[10px] text-[var(--ink-soft)] font-medium">
              90% Pace
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--ring-track)]">
              <div className="h-full bg-[var(--gold)] rounded-full" style={{ width: '90%' }} />
            </div>
          </div>
        </div>

        {/* Card 3: Group Health */}
        <div className="rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-4 shadow-sm relative overflow-hidden flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--sage-soft)]/60 text-[var(--sage)]">
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
              </div>
              <div>
                <div className="text-[9.5px] uppercase tracking-[0.2em] font-medium text-[var(--ink-faint)]">
                  Group Health
                </div>
                <div className="flex items-baseline gap-1 mt-0.5">
                  <span className="font-['Cormorant_Garamond'] text-3xl font-bold text-[var(--ink)] leading-tight">
                    81
                  </span>
                  <span className="text-xs text-[var(--ink-faint)]">/100</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="rounded-full bg-[var(--sage-soft)] px-2 py-0.5 text-[9.5px] font-bold text-[var(--sage)]">
                Strong
              </span>
              <span className="text-xs text-[var(--ink-faint)] cursor-pointer">•••</span>
            </div>
          </div>

          <div className="mt-3 text-[11px] font-medium text-[var(--sage)]">
            ▲ +3 pts WoW
          </div>
        </div>

        {/* Card 4: Needs Attention */}
        <div className="rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-4 shadow-sm relative overflow-hidden flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--crimson-soft)] text-[var(--crimson)]">
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                </svg>
              </div>
              <div>
                <div className="text-[9.5px] uppercase tracking-[0.2em] font-medium text-[var(--ink-faint)]">
                  Needs Attention
                </div>
                <div className="font-['Cormorant_Garamond'] text-3xl font-bold text-[var(--crimson)] leading-tight">
                  4 Alerts
                </div>
              </div>
            </div>
            <span className="text-xs text-[var(--ink-faint)] cursor-pointer">•••</span>
          </div>

          <div className="mt-3 text-[11px] font-medium text-[var(--crimson)]">
            2 revenue leaks live
          </div>
        </div>

        {/* Card 5: Attendance */}
        <div className="rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-4 shadow-sm relative overflow-hidden flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--sage-soft)]/60 text-[var(--sage)]">
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
              </div>
              <div>
                <div className="text-[9.5px] uppercase tracking-[0.2em] font-medium text-[var(--ink-faint)]">
                  Attendance
                </div>
                <div className="font-['Cormorant_Garamond'] text-3xl font-bold text-[var(--ink)] leading-tight">
                  94.2%
                </div>
              </div>
            </div>

            <span className="rounded-full bg-[var(--sage-soft)] px-2 py-0.5 text-[9px] font-bold text-[var(--sage)] uppercase tracking-wider">
              Verified
            </span>
          </div>

          <div className="mt-3 text-[11px] text-[var(--ink-soft)] font-medium">
            187 staff on shift
          </div>
        </div>
      </div>
    </div>
  )
}
