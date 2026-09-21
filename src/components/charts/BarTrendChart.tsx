import { useState } from 'react'

interface BarItem {
  label: string
  value: number
  sublabel?: string
  color?: 'gold' | 'sage' | 'crim' | string
}

interface BarTrendChartProps {
  data: BarItem[]
  height?: number
  formatValue?: (v: number) => string
  barWidth?: number
}

export function BarTrendChart({
  data,
  height = 180,
  formatValue = (v) => v.toLocaleString('en-IN'),
  barWidth = 14,
}: BarTrendChartProps) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null)

  if (!data || data.length === 0) {
    return (
      <div
        style={{ height }}
        className="flex items-center justify-center text-xs uppercase tracking-widest text-[var(--ink-faint)]"
      >
        No bar data available
      </div>
    )
  }

  const maxVal = Math.max(...data.map((d) => d.value), 1)

  return (
    <div className="relative w-full" style={{ height }}>
      <div className="flex h-full items-end justify-between gap-1.5 pt-6 pb-6">
        {data.map((item, index) => {
          const heightPct = Math.max(6, Math.round((item.value / maxVal) * 100))
          const isHovered = hoverIndex === index
          let bgClass = 'bg-[var(--gold-soft)]'
          if (item.color === 'sage') bgClass = 'bg-[var(--sage)]'
          else if (item.color === 'crim') bgClass = 'bg-[var(--crimson)]'
          else if (item.color === 'gold' || isHovered) bgClass = 'bg-[var(--gold)]'

          return (
            <div
              key={index}
              className="group relative flex flex-1 flex-col items-center h-full justify-end cursor-pointer"
              onMouseEnter={() => setHoverIndex(index)}
              onMouseLeave={() => setHoverIndex(null)}
            >
              {/* Tooltip on hover */}
              {isHovered && (
                <div className="pointer-events-none absolute -top-8 z-30 whitespace-nowrap rounded border border-[var(--line)] bg-[var(--surface)] px-2 py-0.5 text-center text-[10px] shadow">
                  <span className="font-semibold text-[var(--ink)]">{formatValue(item.value)}</span>
                  {item.sublabel && <span className="ml-1 text-[var(--ink-faint)]">({item.sublabel})</span>}
                </div>
              )}

              {/* Bar */}
              <div
                className={`w-full rounded-t transition-all duration-300 ${bgClass} ${
                  isHovered ? 'opacity-100 scale-y-105' : 'opacity-85'
                }`}
                style={{
                  height: `${heightPct}%`,
                  maxWidth: barWidth,
                }}
              />

              {/* Label */}
              <div className="mt-2 text-[9px] uppercase tracking-[0.14em] text-[var(--ink-faint)] truncate max-w-[40px] text-center">
                {item.label}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
