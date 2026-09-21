interface ActiveLeakTickerProps {
  onViewAlerts?: () => void
}

export function ActiveLeakTicker({ onViewAlerts }: ActiveLeakTickerProps) {
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-full border border-[var(--line)] bg-[var(--surface)] px-6 py-2.5 shadow-sm text-xs backdrop-blur-sm">
        <div className="flex flex-wrap items-center gap-4 sm:gap-6 overflow-x-auto">
          {/* Badge */}
          <div className="flex items-center gap-2 font-bold tracking-wider text-[var(--crimson)] shrink-0">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[var(--crimson)] opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[var(--crimson)]" />
            </span>
            <span className="uppercase text-[11px] font-semibold tracking-[0.16em]">
              Active Leak Ticker
            </span>
          </div>

          <span className="text-[var(--line)] hidden sm:inline">|</span>

          {/* Alert 1 */}
          <div className="flex items-center gap-1.5 text-[var(--ink)] shrink-0 font-medium">
            <span className="font-semibold text-[var(--ink)]">Kampai:</span>
            <span className="text-[var(--ink-soft)]">Weekday fill at 58%</span>
            <span className="text-[var(--ink-faint)]">(Gap ~ ₹2.8L/mo)</span>
          </div>

          <span className="text-[var(--line)] hidden md:inline">|</span>

          {/* Alert 2 */}
          <div className="flex items-center gap-1.5 text-[var(--ink)] shrink-0 font-medium">
            <span className="font-semibold text-[var(--ink)]">Basque:</span>
            <span className="text-[var(--ink-soft)]">Aggregator share 34%</span>
            <span className="text-[var(--ink-faint)]">(Bleed ~ ₹67K/mo)</span>
          </div>

          <span className="text-[var(--line)] hidden lg:inline">|</span>

          {/* Alert 3 */}
          <div className="flex items-center gap-1.5 text-[var(--ink)] shrink-0 font-medium">
            <span className="font-semibold text-[var(--ink)]">Catering:</span>
            <span className="text-[var(--ink-soft)]">₹11.5L pipeline stalled &gt;10d</span>
          </div>
        </div>

        {/* Right CTA */}
        <button
          type="button"
          onClick={onViewAlerts}
          className="flex items-center gap-1 text-[11px] font-semibold text-[var(--gold)] hover:text-[var(--ink)] transition-colors shrink-0 uppercase tracking-wider"
        >
          <span>View All Alerts</span>
          <span>→</span>
        </button>
      </div>
    </div>
  )
}
