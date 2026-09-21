import { fmtL } from '../data/seed'
import type { GroupSummary } from '../data/seed'

export function GroupStrip({ group }: { group: GroupSummary }) {
  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 pt-3 pb-2">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {/* Card 1: Revenue Today */}
        <div className="group relative overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-3.5 shadow-sm transition-all hover:border-[var(--gold)] hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-[9.5px] uppercase tracking-[0.2em] font-medium text-[var(--ink-faint)]">
              Revenue Today
            </span>
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--sage)] animate-pulse" />
          </div>
          <div className="mt-1 font-['Cormorant_Garamond'] text-2xl sm:text-3xl font-bold text-[var(--ink)]">
            {fmtL(group.revToday)}
          </div>
          <div className="mt-1 flex items-center gap-1 text-[11px] font-medium text-[var(--sage)]">
            <span>▲</span>
            <span>+7.2% vs last week</span>
          </div>
          {/* Subtle bottom gradient accent */}
          <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-[var(--gold)]/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
        </div>

        {/* Card 2: Revenue MTD */}
        <div className="group relative overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-3.5 shadow-sm transition-all hover:border-[var(--gold)] hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-[9.5px] uppercase tracking-[0.2em] font-medium text-[var(--ink-faint)]">
              Revenue MTD
            </span>
            <span className="text-[10px] text-[var(--gold)] font-semibold">90% Pace</span>
          </div>
          <div className="mt-1 font-['Cormorant_Garamond'] text-2xl sm:text-3xl font-bold text-[var(--ink)]">
            {fmtL(group.revMTD)}
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--ring-track)]">
            <div className="h-full bg-[var(--gold)] rounded-full" style={{ width: '90%' }} />
          </div>
        </div>

        {/* Card 3: Group Health */}
        <div className="group relative overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-3.5 shadow-sm transition-all hover:border-[var(--gold)] hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-[9.5px] uppercase tracking-[0.2em] font-medium text-[var(--ink-faint)]">
              Group Health
            </span>
            <span className="rounded-full bg-[var(--sage-soft)] px-1.5 py-0.5 text-[9px] font-bold text-[var(--sage)]">
              Strong
            </span>
          </div>
          <div className="mt-1 flex items-baseline gap-1">
            <span className="font-['Cormorant_Garamond'] text-2xl sm:text-3xl font-bold text-[var(--sage)]">
              81
            </span>
            <span className="text-xs text-[var(--ink-faint)]">/100</span>
          </div>
          <div className="mt-1 text-[11px] text-[var(--sage)] font-medium">
            ▲ +3 pts WoW
          </div>
        </div>

        {/* Card 4: Needs Attention */}
        <div className="group relative overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-3.5 shadow-sm transition-all hover:border-[var(--crimson)] hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-[9.5px] uppercase tracking-[0.2em] font-medium text-[var(--ink-faint)]">
              Needs Attention
            </span>
            <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--crimson)] px-1 text-[9px] font-bold text-white">
              {group.alerts}
            </span>
          </div>
          <div className="mt-1 font-['Cormorant_Garamond'] text-2xl sm:text-3xl font-bold text-[var(--crimson)]">
            {group.alerts} Alerts
          </div>
          <div className="mt-1 text-[11px] text-[var(--crimson)] font-medium">
            2 revenue leaks live
          </div>
        </div>

        {/* Card 5: Geo Attendance */}
        <div className="col-span-2 sm:col-span-1 group relative overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-3.5 shadow-sm transition-all hover:border-[var(--gold)] hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-[9.5px] uppercase tracking-[0.2em] font-medium text-[var(--ink-faint)]">
              Attendance
            </span>
            <span className="text-[9px] uppercase tracking-wider font-semibold text-[var(--sage)]">
              Verified
            </span>
          </div>
          <div className="mt-1 font-['Cormorant_Garamond'] text-2xl sm:text-3xl font-bold text-[var(--ink)]">
            94.2%
          </div>
          <div className="mt-1 text-[11px] text-[var(--ink-soft)]">
            187 staff on shift
          </div>
        </div>
      </div>
    </div>
  )
}
