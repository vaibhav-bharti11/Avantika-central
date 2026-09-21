import { useState, useId } from 'react'

interface DataPoint {
  date: string
  label: string
  value: number
  prevValue?: number
}

interface AreaTrendChartProps {
  data: DataPoint[]
  valuePrefix?: string
  formatValue?: (val: number) => string
  height?: number
  lineColor?: string
  fillColor?: string
  showComparison?: boolean
  comparisonLabel?: string
}

export function AreaTrendChart({
  data,
  valuePrefix = '',
  formatValue = (v) => v.toLocaleString('en-IN'),
  height = 240,
  lineColor = 'var(--gold)',
  fillColor = 'var(--gold)',
  showComparison = false,
  comparisonLabel = 'Previous Period',
}: AreaTrendChartProps) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null)
  const gradientId = useId()

  if (!data || data.length === 0) {
    return (
      <div
        style={{ height }}
        className="flex items-center justify-center text-xs tracking-widest uppercase text-[var(--ink-faint)]"
      >
        No chart data available for this range
      </div>
    )
  }

  const values = data.map((d) => d.value)
  const prevValues = data.map((d) => d.prevValue || 0)
  const allValues = showComparison ? [...values, ...prevValues] : values
  const maxVal = Math.max(...allValues, 1)
  const minVal = Math.min(...allValues, 0)
  const range = maxVal - minVal || 1

  const width = 800 // Virtual coordinate width
  const paddingX = 24
  const paddingTop = 20
  const paddingBottom = 30
  const chartWidth = width - paddingX * 2
  const chartHeight = height - paddingTop - paddingBottom

  const getX = (i: number) => paddingX + (i / Math.max(1, data.length - 1)) * chartWidth
  const getY = (val: number) => paddingTop + chartHeight - ((val - minVal) / range) * chartHeight

  // Create smooth Bezier curve SVG path
  const points = data.map((d, i) => [getX(i), getY(d.value)])
  let linePath = ''
  if (points.length > 0) {
    linePath = `M ${points[0][0]} ${points[0][1]}`
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i === 0 ? 0 : i - 1]
      const p1 = points[i]
      const p2 = points[i + 1]
      const p3 = points[i + 2] || p2
      const cp1x = p1[0] + (p2[0] - p0[0]) / 6
      const cp1y = p1[1] + (p2[1] - p0[1]) / 6
      const cp2x = p2[0] - (p3[0] - p1[0]) / 6
      const cp2y = p2[1] - (p3[1] - p1[1]) / 6
      linePath += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2[0]} ${p2[1]}`
    }
  }

  const areaPath = linePath
    ? `${linePath} L ${points[points.length - 1][0]} ${paddingTop + chartHeight} L ${points[0][0]} ${paddingTop + chartHeight} Z`
    : ''

  // Comparison dotted line path
  let prevLinePath = ''
  if (showComparison) {
    const prevPoints = data.map((d, i) => [getX(i), getY(d.prevValue || 0)])
    if (prevPoints.length > 0) {
      prevLinePath = `M ${prevPoints[0][0]} ${prevPoints[0][1]}`
      for (let i = 0; i < prevPoints.length - 1; i++) {
        const cp1x = prevPoints[i][0] + (prevPoints[i + 1][0] - prevPoints[i][0]) / 2
        prevLinePath += ` C ${cp1x} ${prevPoints[i][1]}, ${cp1x} ${prevPoints[i + 1][1]}, ${prevPoints[i + 1][0]} ${prevPoints[i + 1][1]}`
      }
    }
  }

  const activePoint = hoverIndex !== null ? data[hoverIndex] : null
  const activeX = hoverIndex !== null ? getX(hoverIndex) : 0
  const activeY = hoverIndex !== null ? getY(data[hoverIndex].value) : 0

  return (
    <div className="relative w-full select-none" onMouseLeave={() => setHoverIndex(null)}>
      {/* Chart Canvas */}
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full overflow-visible"
        style={{ height }}
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={fillColor} stopOpacity="0.22" />
            <stop offset="90%" stopColor={fillColor} stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Horizontal grid lines */}
        {[0, 0.33, 0.66, 1].map((ratio) => {
          const y = paddingTop + chartHeight * ratio
          const gridVal = maxVal - ratio * range
          return (
            <g key={ratio}>
              <line
                x1={paddingX}
                y1={y}
                x2={width - paddingX}
                y2={y}
                stroke="var(--line)"
                strokeWidth="1"
                strokeDasharray="3 4"
              />
              <text
                x={paddingX}
                y={y - 4}
                fill="var(--ink-faint)"
                fontSize="9.5"
                fontFamily="'Jost', sans-serif"
                letterSpacing="0.08em"
              >
                {valuePrefix}
                {formatValue(Math.round(gridVal))}
              </text>
            </g>
          )
        })}

        {/* Gradient fill area */}
        {areaPath && <path d={areaPath} fill={`url(#${gradientId})`} />}

        {/* Comparison Line */}
        {showComparison && prevLinePath && (
          <path
            d={prevLinePath}
            fill="none"
            stroke="var(--ink-faint)"
            strokeWidth="1.5"
            strokeDasharray="4 4"
            opacity="0.65"
          />
        )}

        {/* Main Trend Line */}
        {linePath && (
          <path
            d={linePath}
            fill="none"
            stroke={lineColor}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Interactive Hover Point & Indicator */}
        {hoverIndex !== null && (
          <g>
            <line
              x1={activeX}
              y1={paddingTop}
              x2={activeX}
              y2={paddingTop + chartHeight}
              stroke={lineColor}
              strokeWidth="1.2"
              strokeDasharray="2 3"
              opacity="0.8"
            />
            <circle
              cx={activeX}
              cy={activeY}
              r="5.5"
              fill="var(--surface)"
              stroke={lineColor}
              strokeWidth="2.5"
            />
          </g>
        )}

        {/* Invisible hit targets for mouse tracking */}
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

      {/* Floating Tooltip */}
      {hoverIndex !== null && activePoint && (
        <div
          className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-center shadow-lg transition-all"
          style={{
            left: `${(activeX / width) * 100}%`,
            top: `${Math.max(10, activeY - 14)}px`,
          }}
        >
          <div className="text-[9.5px] uppercase tracking-[0.2em] text-[var(--ink-faint)]">
            {activePoint.label}
          </div>
          <div className="font-['Cormorant_Garamond'] text-lg font-semibold leading-tight text-[var(--ink)]">
            {valuePrefix}
            {formatValue(activePoint.value)}
          </div>
          {showComparison && activePoint.prevValue !== undefined && (
            <div className="mt-0.5 text-[10px] text-[var(--ink-soft)]">
              {comparisonLabel}: {valuePrefix}
              {formatValue(activePoint.prevValue)}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
