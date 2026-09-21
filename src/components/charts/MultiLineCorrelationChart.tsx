import { useState } from 'react'
import { formatRupee, formatShortNumber } from '../../data/analyticsService'

export interface CorrelationDataPoint {
  date: string
  label: string
  revenue: number
  socialMetric: number
  orders?: number
}

interface MultiLineCorrelationChartProps {
  data: CorrelationDataPoint[]
  socialMetricLabel?: string
  height?: number
}

export function MultiLineCorrelationChart({
  data,
  socialMetricLabel = 'Instagram Reach',
  height = 260,
}: MultiLineCorrelationChartProps) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null)

  if (!data || data.length === 0) {
    return (
      <div
        style={{ height }}
        className="flex items-center justify-center text-xs uppercase tracking-widest text-[var(--ink-faint)]"
      >
        Insufficient correlation points
      </div>
    )
  }

  const width = 800
  const paddingX = 40
  const paddingTop = 24
  const paddingBottom = 32
  const chartWidth = width - paddingX * 2
  const chartHeight = height - paddingTop - paddingBottom

  const revValues = data.map((d) => d.revenue)
  const socValues = data.map((d) => d.socialMetric)

  const maxRev = Math.max(...revValues, 1)
  const minRev = Math.min(...revValues, 0)
  const revRange = maxRev - minRev || 1

  const maxSoc = Math.max(...socValues, 1)
  const minSoc = Math.min(...socValues, 0)
  const socRange = maxSoc - minSoc || 1

  const getX = (i: number) => paddingX + (i / Math.max(1, data.length - 1)) * chartWidth
  const getRevY = (v: number) => paddingTop + chartHeight - ((v - minRev) / revRange) * chartHeight
  const getSocY = (v: number) => paddingTop + chartHeight - ((v - minSoc) / socRange) * chartHeight

  // Smooth path for Revenue (Gold)
  const revPoints = data.map((d, i) => [getX(i), getRevY(d.revenue)])
  let revPath = ''
  if (revPoints.length > 0) {
    revPath = `M ${revPoints[0][0]} ${revPoints[0][1]}`
    for (let i = 0; i < revPoints.length - 1; i++) {
      const cp1x = revPoints[i][0] + (revPoints[i + 1][0] - revPoints[i][0]) / 2
      revPath += ` C ${cp1x} ${revPoints[i][1]}, ${cp1x} ${revPoints[i + 1][1]}, ${revPoints[i + 1][0]} ${revPoints[i + 1][1]}`
    }
  }

  // Smooth path for Social Metric (Sage)
  const socPoints = data.map((d, i) => [getX(i), getSocY(d.socialMetric)])
  let socPath = ''
  if (socPoints.length > 0) {
    socPath = `M ${socPoints[0][0]} ${socPoints[0][1]}`
    for (let i = 0; i < socPoints.length - 1; i++) {
      const cp1x = socPoints[i][0] + (socPoints[i + 1][0] - socPoints[i][0]) / 2
      socPath += ` C ${cp1x} ${socPoints[i][1]}, ${cp1x} ${socPoints[i + 1][1]}, ${socPoints[i + 1][0]} ${socPoints[i + 1][1]}`
    }
  }

  const activePoint = hoverIndex !== null ? data[hoverIndex] : null
  const activeX = hoverIndex !== null ? getX(hoverIndex) : 0
  const activeRevY = hoverIndex !== null ? getRevY(data[hoverIndex].revenue) : 0
  const activeSocY = hoverIndex !== null ? getSocY(data[hoverIndex].socialMetric) : 0

  return (
    <div className="relative w-full select-none" onMouseLeave={() => setHoverIndex(null)}>
      {/* Legend & Dual Axis Indicator */}
      <div className="mb-2 flex items-center justify-between text-[11px] text-[var(--ink-soft)]">
        <div className="flex items-center gap-6">
          <span className="flex items-center gap-2">
            <span className="inline-block h-2 w-4 rounded-full bg-[var(--gold)]" />
            <span className="uppercase tracking-[0.16em]">Business Revenue (₹)</span>
          </span>
          <span className="flex items-center gap-2">
            <span className="inline-block h-2 w-4 rounded-full bg-[var(--sage)]" />
            <span className="uppercase tracking-[0.16em]">{socialMetricLabel}</span>
          </span>
        </div>
        <span className="text-[10px] uppercase tracking-[0.14em] text-[var(--ink-faint)]">
          Dual-axis scale
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full overflow-visible"
        style={{ height }}
        preserveAspectRatio="none"
      >
        {/* Horizontal grid lines */}
        {[0, 0.5, 1].map((ratio) => {
          const y = paddingTop + chartHeight * ratio
          const revVal = maxRev - ratio * revRange
          const socVal = maxSoc - ratio * socRange
          return (
            <g key={ratio}>
              <line
                x1={paddingX}
                y1={y}
                x2={width - paddingX}
                y2={y}
                stroke="var(--line)"
                strokeWidth="1"
                strokeDasharray="2 4"
              />
              {/* Left Y label (Revenue) */}
              <text
                x={paddingX - 6}
                y={y + 3}
                textAnchor="end"
                fill="var(--gold)"
                fontSize="9.5"
                fontFamily="'Jost', sans-serif"
              >
                {formatRupee(Math.round(revVal))}
              </text>
              {/* Right Y label (Social) */}
              <text
                x={width - paddingX + 6}
                y={y + 3}
                textAnchor="start"
                fill="var(--sage)"
                fontSize="9.5"
                fontFamily="'Jost', sans-serif"
              >
                {formatShortNumber(Math.round(socVal))}
              </text>
            </g>
          )
        })}

        {/* Revenue curve (Gold) */}
        {revPath && (
          <path
            d={revPath}
            fill="none"
            stroke="var(--gold)"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Social curve (Sage) */}
        {socPath && (
          <path
            d={socPath}
            fill="none"
            stroke="var(--sage)"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Hover Crosshair */}
        {hoverIndex !== null && (
          <g>
            <line
              x1={activeX}
              y1={paddingTop}
              x2={activeX}
              y2={paddingTop + chartHeight}
              stroke="var(--ink-soft)"
              strokeWidth="1"
              strokeDasharray="2 3"
              opacity="0.6"
            />
            <circle cx={activeX} cy={activeRevY} r="5" fill="var(--surface)" stroke="var(--gold)" strokeWidth="2" />
            <circle cx={activeX} cy={activeSocY} r="5" fill="var(--surface)" stroke="var(--sage)" strokeWidth="2" />
          </g>
        )}

        {/* Invisible mouse track targets */}
        {data.map((_, i) => {
          const targetWidth = chartWidth / data.length
          return (
            <rect
              key={i}
              x={getX(i) - targetWidth / 2}
              y={0}
              width={targetWidth}
              height={height}
              fill="transparent"
              className="cursor-pointer"
              onMouseEnter={() => setHoverIndex(i)}
            />
          )
        })}

        {/* X-axis labels */}
        {data
          .filter((_, i) => i === 0 || i === Math.floor(data.length / 2) || i === data.length - 1)
          .map((d) => {
            const index = data.findIndex((item) => item.date === d.date)
            return (
              <text
                key={d.date}
                x={getX(index)}
                y={height - 8}
                textAnchor={index === 0 ? 'start' : index === data.length - 1 ? 'end' : 'middle'}
                fill="var(--ink-faint)"
                fontSize="10"
                fontFamily="'Jost', sans-serif"
                letterSpacing="0.12em"
                style={{ textTransform: 'uppercase' }}
              >
                {d.label}
              </text>
            )
          })}
      </svg>

      {/* Floating dual tooltip */}
      {hoverIndex !== null && activePoint && (
        <div
          className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-full rounded-xl border border-[var(--line)] bg-[var(--surface)] p-3 shadow-xl"
          style={{
            left: `${(activeX / width) * 100}%`,
            top: `${Math.max(10, Math.min(activeRevY, activeSocY) - 16)}px`,
          }}
        >
          <div className="text-[9.5px] uppercase tracking-[0.2em] text-[var(--ink-faint)]">
            {activePoint.label}
          </div>
          <div className="mt-1 flex items-center gap-4 text-xs font-medium">
            <span className="text-[var(--gold)]">
              Revenue: <strong className="font-['Cormorant_Garamond'] text-base font-semibold">{formatRupee(activePoint.revenue)}</strong>
            </span>
            <span className="text-[var(--sage)]">
              {socialMetricLabel}: <strong className="font-['Cormorant_Garamond'] text-base font-semibold">{formatShortNumber(activePoint.socialMetric)}</strong>
            </span>
          </div>
          {activePoint.orders && (
            <div className="mt-1 text-[10px] text-[var(--ink-soft)]">
              Guest Orders: {activePoint.orders}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
