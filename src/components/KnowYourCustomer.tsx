import { useState } from 'react'
import type { CompanyId } from '../data/types'
import { outletFor } from '../data/sheet'
import { KPI_DEFAULTS, kpiBounds } from '../data/kpiTargets'
import type { KpiKey } from '../data/kpiTargets'
import { saveKpiTarget, useKpiTargets } from '../hooks/useKpiTargets'
import { Empty, LABEL, Phase2Lock, SERIF } from './ui'
import { PANEL } from './Tiles'

const SUBTABS = [{ key: 'profile', label: 'Guest profile' }, { key: 'targets', label: 'Target setting' }] as const
type Sub = (typeof SUBTABS)[number]['key']

const ROWS: { key: KpiKey; title: string; unit: '%' | '★'; help: string }[] = [
  { key: 'customer_info_pct', title: 'Customer numbers collected', unit: '%', help: 'Share of bills that should have a guest phone number collected.' },
  { key: 'feedbacks_pct', title: 'Feedbacks', unit: '%', help: 'Share of bills that should have a guest feedback response.' },
  { key: 'google_rating_bar', title: 'Google rating', unit: '★', help: 'The rating must be above this to count as achieved.' },
  { key: 'zomato_rating_bar', title: 'Zomato rating', unit: '★', help: 'The rating must be above this to count as achieved.' },
]

function TargetRow({ outletId, row, current, setAt, add }: { outletId: string; row: (typeof ROWS)[number]; current: number; setAt?: string; add: (r: Record<string, string>) => void }) {
  const [draft, setDraft] = useState(String(current))
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [lo, hi] = kpiBounds(row.key)
  const n = Number(draft)
  const valid = draft.trim() !== '' && Number.isFinite(n) && n >= lo && n <= hi && (row.unit === '%' ? Number.isInteger(n) : /^\d(\.\d{1,2})?$/.test(draft.trim()))
  const dirty = valid && n !== current
  const save = async () => {
    setBusy(true); setMsg(null)
    const r = await saveKpiTarget({ outlet_id: outletId, kpi: row.key, value: n })
    setBusy(false)
    if (r.ok) { add(r.row); setMsg({ ok: true, text: 'Saved. The scorecard now uses this target.' }) }
    else setMsg({ ok: false, text: r.message })
  }
  return (
    <section className={`${PANEL} p-5`}>
      <h4 className={`${SERIF} text-2xl font-bold text-[var(--ink)]`}>{row.title}</h4>
      <p className="text-xs text-[var(--ink-soft)]">{row.help}</p>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <label className="block">
          <span className={LABEL}>{row.unit === '%' ? 'Target, % of bills' : 'Target, above'}</span>
          <div className="mt-1 flex min-h-[40px] items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--bg-soft)] px-3">
            <input
              inputMode="decimal"
              value={draft}
              onChange={(e) => { setDraft(e.target.value); setMsg(null) }}
              aria-invalid={!valid}
              className="w-20 bg-transparent py-2 text-lg font-semibold tabular-nums text-[var(--ink)] outline-none"
            />
            <span className="text-sm text-[var(--ink-soft)]">{row.unit}</span>
          </div>
        </label>
        <button
          type="button"
          disabled={!dirty || busy}
          onClick={() => void save()}
          className="min-h-[40px] rounded-xl bg-[var(--ink)] px-5 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--bg)] disabled:opacity-40"
        >
          {busy ? 'Saving…' : 'Save'}
        </button>
        {current !== KPI_DEFAULTS[row.key] && (
          <button type="button" disabled={busy} onClick={() => setDraft(String(KPI_DEFAULTS[row.key]))} className="min-h-[40px] rounded-xl px-3 text-xs text-[var(--ink-soft)] underline">
            Use standard {KPI_DEFAULTS[row.key]}{row.unit}
          </button>
        )}
      </div>
      <p className="mt-2 text-xs text-[var(--ink-soft)]">
        Now {current}{row.unit}{setAt ? `, set ${setAt.slice(0, 10)}` : ', the standard target (nothing saved yet)'}.
        {!valid && draft.trim() !== '' ? ` Allowed: ${lo} to ${hi}${row.unit === '%' ? ', whole numbers' : ', up to two decimals'}.` : ''}
      </p>
      {msg && <p role="status" className={`mt-2 text-xs font-semibold ${msg.ok ? 'text-[var(--sage)]' : 'text-[var(--crimson)]'}`}>{msg.text}</p>}
    </section>
  )
}

/** Know Your Customer: guest profile (no feed yet) and the targets the Overview scorecard is judged against. */
export function KnowYourCustomer({ companyId }: { companyId: CompanyId }) {
  const [sub, setSub] = useState<Sub>('targets')
  const outletId = outletFor(companyId)
  const { targets, setAt, loading, add } = useKpiTargets(outletId ?? '')
  return (
    <div className="space-y-4">
      <div role="tablist" className="flex gap-1.5 overflow-x-auto">
        {SUBTABS.map((t) => (
          <button
            key={t.key}
            role="tab"
            aria-selected={sub === t.key}
            type="button"
            onClick={() => setSub(t.key)}
            className={`min-h-[40px] whitespace-nowrap rounded-full px-4 text-xs font-medium ${sub === t.key ? 'bg-[var(--ink)] text-[var(--bg)]' : 'border border-[var(--line)] bg-[var(--surface)] text-[var(--ink-soft)]'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {sub === 'profile' && (
        // Phase 2, locked exactly like Margin after purchases. When it is built it draws on the walk-in
        // leads records and Instagram together: repeat against first-time guests, visits per guest, visits
        // by day and hour from the visit timestamps, feedback scores and loyalty counts, all aggregated.
        // Age and city are not captured by the check-in form, so they are not estimated here.
        <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6">
          {/* Two sources, side by side, each showing its own data. Behind the lock until both paths exist. */}
          <Phase2Lock>
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2" role="group" aria-label="Guest profile source">
                <button type="button" className="min-h-[44px] rounded-full border border-[var(--ink)] bg-[var(--ink)] px-4 text-xs font-medium text-[var(--bg)]">Walk-in leads</button>
                <button type="button" className="min-h-[44px] rounded-full border border-[var(--line)] bg-[var(--surface)] px-4 text-xs font-medium text-[var(--ink-soft)]">Instagram</button>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <section className="rounded-2xl bg-[var(--bg-soft)] p-4">
                  <p className={`${LABEL}`}>Walk-in leads</p>
                  <p className="mt-1 text-xs text-[var(--ink-soft)]">Repeat against first-time guests, visits per guest, visits by day and by hour from the visit timestamps, feedback scores, loyalty member counts.</p>
                </section>
                <section className="rounded-2xl bg-[var(--bg-soft)] p-4">
                  <p className={`${LABEL}`}>Instagram</p>
                  <p className="mt-1 text-xs text-[var(--ink-soft)]">Reach and impressions, and the audience the account can see, once the Meta app exists.</p>
                </section>
              </div>
            </div>
          </Phase2Lock>
        </div>
      )}

      {sub === 'targets' && (
        <div className="space-y-3">
          <div>
            <h3 className={`${SERIF} text-3xl font-bold text-[var(--ink)]`}>Target setting</h3>
            <p className="text-xs text-[var(--ink-soft)]">The targets behind the Overview scorecard for this outlet. Each save is recorded with its date and the latest one is used.</p>
          </div>
          {!outletId ? <Empty>This wing has no till, so it has no scorecard targets.</Empty> : loading ? <p className="text-sm text-[var(--ink-soft)]">Reading saved targets…</p> : (
            <div className="grid gap-4 md:grid-cols-2">
              {ROWS.map((row) => (
                <TargetRow key={`${outletId}-${row.key}-${targets[row.key]}`} outletId={outletId} row={row} current={targets[row.key]} setAt={setAt[row.key]} add={add} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
