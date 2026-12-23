import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useSheet } from '../context/SheetContext'
import { saveOverrides, useOverrides } from '../hooks/useOverrides'
import { useFounderData } from '../hooks/useFounderData'
import { FIELDS, NONE, addEdit, applyOverrides, isActive } from '../data/overrides'
import type { Edit, Field, Overrides } from '../data/overrides'
import { addDays, channelSplit, istToday, summarize, tenderSplit } from '../data/sheet'
import { pacing } from '../data/founder'
import { OUTLET_LIST, inr } from '../data/feeds'
import { Dialog } from './Dialog'
import { LABEL, SERIF } from './ui'

/** A screen lock for the editor, not a security boundary: the code ships to the browser. */
const PASSCODE = '9870'

const TILLS = OUTLET_LIST.filter((o) => o.financeId) as ((typeof OUTLET_LIST)[number] & { financeId: string })[]
const NAMES: Record<Field, string> = { netSales: 'Net sales', totalSales: 'Gross sales', orders: 'Orders', covers: 'Covers', tax: 'Tax', discount: 'Discounts' }
const INPUT = 'mt-1 w-full rounded-xl border bg-[var(--surface)] px-3 py-2 text-sm tabular-nums text-[var(--ink)] outline-none focus:border-[#ad8143]'
const BUTTON = 'min-h-[40px] rounded-2xl px-4 text-sm font-semibold disabled:opacity-40'

const LockIcon = ({ open }: { open: boolean }) => (
  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="5" y="11" width="14" height="10" rx="2" />
    <path d={open ? 'M8 11V7a4 4 0 0 1 7.5-1.9' : 'M8 11V7a4 4 0 0 1 8 0v4'} />
  </svg>
)

export function FinanceLock() {
  const [open, setOpen] = useState(false)
  const [unlocked, setUnlocked] = useState(false)
  const active = isActive(useOverrides())
  const close = () => {
    setOpen(false)
    setUnlocked(false)
  }
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={active ? 'Figures editor: edited figures are showing' : 'Figures editor'}
        title={active ? 'Edited figures are showing' : 'Locked'}
        className={`inline-flex h-9 w-9 items-center justify-center rounded-full transition-opacity hover:opacity-100 focus-visible:opacity-100 ${active ? 'text-[#ad8143] opacity-90' : 'opacity-50'}`}
      >
        <LockIcon open={active} />
      </button>
      {open && (
        <Dialog title={unlocked ? 'All brand finance' : 'Locked'} sub={unlocked ? 'Edits show across the dashboard in this browser. The sheet is not changed.' : undefined} onClose={close}>
          <div className="normal-case tracking-normal text-left">{unlocked ? <Editor onDone={close} /> : <Passcode onOk={() => setUnlocked(true)} />}</div>
        </Dialog>
      )}
    </>
  )
}

function Passcode({ onOk }: { onOk: () => void }) {
  const [code, setCode] = useState('')
  const [wrong, setWrong] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  // The dialog focuses its close button as it opens, so the field takes focus one frame later.
  useEffect(() => {
    const frame = requestAnimationFrame(() => field.current?.focus())
    return () => cancelAnimationFrame(frame)
  }, [])
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (code === PASSCODE) return onOk()
    setWrong(true)
    setCode('')
  }
  return (
    <form onSubmit={submit} className="mx-auto max-w-xs py-4">
      <label className={LABEL} htmlFor="figures-passcode">Passcode</label>
      <input id="figures-passcode" type="password" inputMode="numeric" autoComplete="off" ref={field} value={code} onChange={(e) => { setCode(e.target.value); setWrong(false) }} className={`${INPUT} border-[var(--line)] text-center tracking-[0.5em]`} />
      <p role="alert" className="mt-2 min-h-[1.25rem] text-xs text-[var(--crimson)]">{wrong ? 'That passcode is not correct.' : ''}</p>
      <button type="submit" disabled={!code} className={`${BUTTON} w-full bg-[var(--ink)] text-[var(--bg)]`}>Unlock</button>
    </form>
  )
}

type Preset = 'month' | 'latest' | 'week' | 'custom'

function Editor({ onDone }: { onDone: () => void }) {
  const { days, channels, tenders } = useSheet()
  const { data: founder } = useFounderData()
  const overrides = useOverrides()
  const today = istToday()
  const month = today.slice(0, 7)
  const latest = days.reduce((a, d) => (d.date > a ? d.date : a), '') || today
  const [preset, setPreset] = useState<Preset>('month')
  const [custom, setCustom] = useState({ from: latest, to: latest })
  const [draft, setDraft] = useState<Record<string, string>>({})

  const [from, to] =
    preset === 'month' ? [`${month}-01`, today]
    : preset === 'latest' ? [latest, latest]
    : preset === 'week' ? [addDays(latest, -6), latest]
    : [custom.from || latest, custom.to || latest].sort()
  const range = { start: from, end: to, prevStart: from, prevEnd: from }
  // A draft belongs to the range it was typed against, so changing the range drops it.
  const pick = (p: Preset) => { setPreset(p); setDraft({}) }

  const typed = (key: string): number | undefined => {
    const s = draft[key]?.replace(/,/g, '').trim()
    return s && Number.isFinite(Number(s)) && Number(s) >= 0 ? Number(s) : undefined
  }
  const invalid = Object.keys(draft).some((k) => draft[k].trim() !== '' && typed(k) === undefined)

  /** The overrides as they would be if the draft were applied. */
  let next: Overrides = overrides
  for (const o of TILLS) {
    const values: Edit['values'] = {}
    const ch: Record<string, number> = {}
    const tn: Record<string, number> = {}
    for (const f of FIELDS) {
      const v = typed(`${o.financeId}.${f}`)
      if (v !== undefined) values[f] = f === 'orders' || f === 'covers' ? Math.round(v) : v
    }
    for (const key of Object.keys(draft)) {
      const [id, kind, ...label] = key.split('.')
      const v = typed(key)
      if (id !== o.financeId || v === undefined) continue
      if (kind === 'channel') ch[label.join('.')] = v
      if (kind === 'tender') tn[label.join('.')] = v
    }
    if (Object.keys({ ...values, ...ch, ...tn }).length) next = addEdit(next, { outletId: o.financeId, from, to, values, channels: ch, tenders: tn })
    const target = typed(`${o.financeId}.target`)
    if (target !== undefined && target > 0) next = { ...next, targets: { ...next.targets, [`${o.financeId}|${month}`]: target } }
  }
  const changed = next !== overrides
  // `days` already carries the saved edits, so the preview lays only the draft on top.
  const preview = applyOverrides(days, channels, tenders, { edits: next.edits.filter((e) => !overrides.edits.includes(e)), targets: {} })
  const group = summarize(preview.days, undefined, range, today)

  // `current` is what the box holds with the draft applied; `before` is what it held without it.
  const input = (key: string, label: string, current: number | null | undefined, before = current) => (
    <label key={key} className="block min-w-0">
      <span className={LABEL}>{label}</span>
      <input
        inputMode="decimal"
        aria-label={label}
        value={draft[key] ?? (current == null ? '' : String(Math.round(current * 100) / 100))}
        placeholder="No data"
        onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))}
        className={`${INPUT} ${draft[key] === undefined ? (current !== before ? 'border-dashed border-[#ad8143]' : 'border-[var(--line)]') : typed(key) === undefined && draft[key].trim() ? 'border-[var(--crimson)]' : 'border-[#ad8143]'}`}
      />
    </label>
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {([['month', 'This month'], ['latest', 'Latest day'], ['week', 'Last 7 days'], ['custom', 'Custom']] as const).map(([p, label]) => (
          <button key={p} type="button" aria-pressed={preset === p} onClick={() => pick(p)} className={`min-h-[36px] rounded-xl px-3 text-xs font-semibold ${preset === p ? 'bg-[var(--ink)] text-[var(--bg)]' : 'border border-[var(--line)] text-[var(--ink-soft)]'}`}>{label}</button>
        ))}
        {preset === 'custom' && (['from', 'to'] as const).map((k) => (
          <input key={k} type="date" aria-label={k} max={today} value={custom[k]} onChange={(e) => { setCustom((c) => ({ ...c, [k]: e.target.value })); setDraft({}) }} className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-2 py-1.5 text-xs" />
        ))}
        <span className="text-[11px] text-[var(--ink-soft)]">{from === to ? from : `${from} to ${to}`}</span>
      </div>

      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[var(--bg-soft)] p-3 sm:grid-cols-4">
        {([['Net sales', inr(group.netSales)], ['Gross sales', inr(group.totalSales)], ['Orders', group.orders?.toLocaleString('en-IN') ?? '—'], ['APC', inr(group.apc)]] as const).map(([l, v]) => (
          <div key={l}>
            <p className={LABEL}>All brands · {l}</p>
            <p className={`${SERIF} text-xl font-bold tabular-nums text-[var(--ink)]`}>{v}</p>
          </div>
        ))}
      </div>

      {TILLS.map((o) => {
        // Boxes left alone show what the draft works them out to be.
        const now = summarize(days, o.financeId, range, today)
        const after = summarize(preview.days, o.financeId, range, today)
        return (
          <section key={o.key} className="rounded-2xl border border-[var(--line)] p-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h4 className={`${SERIF} text-xl font-bold text-[var(--ink)]`}>{o.label}</h4>
              <span className="text-[11px] text-[var(--ink-soft)]">APC {inr(after.apc)} · Avg order {inr(after.avgOrderValue)}</span>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {FIELDS.map((f) => input(`${o.financeId}.${f}`, NAMES[f], after[f], now[f]))}
              {input(`${o.financeId}.target`, `Target ${month}`, pacing(founder.targets, days, o.financeId, today)?.target)}
            </div>
            <details className="mt-2">
              <summary className="cursor-pointer text-xs font-semibold text-[var(--ink-soft)]">Channels and payment modes</summary>
              {([
                ['channel', 'Channel', channelSplit(preview.channels, o.financeId, from, to), channelSplit(channels, o.financeId, from, to)],
                ['tender', 'Paid by', tenderSplit(preview.tenders, o.financeId, from, to), tenderSplit(tenders, o.financeId, from, to)],
              ] as const).map(([kind, title, rows, was]) => (
                <div key={kind} className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {rows.map((r) => input(`${o.financeId}.${kind}.${r.label}`, `${title}: ${r.label}`, r.amount, was.find((w) => w.label === r.label)?.amount))}
                  {!rows.length && <p className="col-span-full text-[11px] text-[var(--ink-soft)]">No {title.toLowerCase()} rows for these dates.</p>}
                </div>
              ))}
            </details>
          </section>
        )
      })}

      <p className="text-[11px] text-[var(--ink-soft)]">
        Type gross or net sales and the rest fill in at the same proportions (dashed boxes), channels and payments included. A figure you type yourself stays as typed. Embassy Catering has no till, so it has no sales to edit.
      </p>

      <div className="sticky -bottom-4 -mx-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] bg-[var(--bg)] px-4 py-3">
        <button type="button" disabled={!isActive(overrides)} onClick={() => { saveOverrides(NONE); onDone() }} className={`${BUTTON} border border-[var(--line)] text-[var(--ink)]`}>Revert to sheet data</button>
        <button type="button" disabled={!changed || invalid} onClick={() => { saveOverrides(next); onDone() }} className={`${BUTTON} bg-[var(--ink)] text-[var(--bg)]`}>Apply to dashboard</button>
      </div>
    </div>
  )
}
