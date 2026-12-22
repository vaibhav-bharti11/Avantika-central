import type { ReactNode } from 'react'
import { LABEL, SERIF } from './ui'
import { BrandMark } from './Logos'

export const PANEL = 'rounded-3xl border border-[var(--line)] bg-[var(--surface)] shadow-[var(--shadow-soft)]'
export const LIFT = 'transition duration-200 hover:border-[var(--gold)] motion-safe:hover:-translate-y-0.5'

const PHOTOS: Record<string, string> = {
  kampai: 'photo-1517248135467-4c7edcad34c4',
  basque: 'photo-1513694203232-719a280e022f',
  elan: 'photo-1550966871-3ed3cdb5ed0c',
  vasantkunj: 'photo-1414235077428-338989a2e8c0',
  embassyC: 'photo-1519741497674-611481863552',
}

export function Delta({ pct }: { pct: number | null }) {
  if (pct === null) return null
  const up = pct >= 0
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${up ? 'bg-[var(--sage-soft)] text-[var(--sage)]' : 'bg-[var(--crimson-soft)] text-[var(--crimson)]'}`}>{up ? '▲' : '▼'} {Math.abs(pct).toFixed(1)}%</span>
}

export function Kpi({ label, value, note, onClick }: { label: string; value: string | null; note: string; onClick?: () => void }) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag {...(onClick ? { type: 'button' as const, onClick } : {})} className={`${PANEL} ${onClick ? LIFT : ''} px-5 py-4 text-left last:col-span-2 lg:last:col-span-1`}>
      <span className={`block ${LABEL}`}>{label}</span>
      <span className={`${SERIF} block text-3xl font-bold tabular-nums leading-tight ${value === null ? 'text-[var(--ink-faint)]' : 'text-[var(--ink)]'}`}>{value ?? '—'}</span>
      <span className="block text-[11px] text-[var(--ink-soft)]">{value === null ? '—' : note}</span>
    </Tag>
  )
}

export function Photo({ brand, name, children, tall }: { brand: string; name: string; children?: ReactNode; tall?: boolean }) {
  return (
    <div className={`relative overflow-hidden bg-neutral-900 ${tall ? 'h-32' : 'h-24'}`}>
      <img src={`https://images.unsplash.com/${PHOTOS[brand]}?auto=format&fit=crop&w=700&q=70`} alt="" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-black/10" />
      <div className="absolute inset-x-4 bottom-3 flex items-end justify-between gap-2 text-white">
        <span className="flex min-w-0 items-center gap-2">
          <BrandMark brand={brand} />
          <span className={`${SERIF} truncate text-xl font-bold leading-none tracking-wide`}>{name}</span>
        </span>
        {children}
      </div>
    </div>
  )
}
