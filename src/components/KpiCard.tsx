import type { ReactNode } from 'react'
import type { Direction } from '../data/seed'

interface KpiCardProps {
  v: ReactNode
  l: ReactNode
  d?: ReactNode
  dir?: Direction
  insight?: string
}

export function KpiCard({ v, l, d, dir, insight }: KpiCardProps) {
  return (
    <div className="kpi-card">
      <div className="kv">{v}</div>
      <div className="kl">{l}</div>
      {d != null && <div className={`kd ${dir === 'up' ? 'up' : 'down'}`}>{d}</div>}
      {insight && (
        <div style={{
          fontSize: 10.5,
          color: 'var(--ink-faint)',
          marginTop: 6,
          paddingTop: 6,
          borderTop: '1px solid var(--line)',
          lineHeight: 1.5,
          letterSpacing: '.01em',
        }}>
          {insight}
        </div>
      )}
    </div>
  )
}
