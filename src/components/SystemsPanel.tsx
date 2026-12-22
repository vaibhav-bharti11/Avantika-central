import { useMemo } from 'react'
import { SOURCES } from '../data/sources'
import type { SourceKey } from '../data/sources'
import type { CompanyId } from '../data/types'
import { isEmbassyRestaurant, outletKey, splitNote } from '../data/feeds'
import type { SheetRow } from '../data/sheet'
import { istToday } from '../data/sheet'
import { useSheet } from '../context/SheetContext'

const CARD = 'rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5'
const OUTLET: Partial<Record<CompanyId, string>> = { basque: 'Basque', kampai: 'Kampai', elan: 'Embassy Elan', vasantkunj: 'Embassy Vasant Kunj' }

const n = (v: string | undefined): number => {
  const x = Number(v)
  return v !== undefined && v.trim() !== '' && Number.isFinite(x) ? x : 0
}
const sum = (rows: SheetRow[], col: string) => rows.reduce((t, r) => t + n(r[col]), 0)
const pct = (a: number, b: number) => (b > 0 ? Math.round((100 * a) / b) : null)

function Stat({ v, l, note }: { v: string; l: string; note?: string }) {
  return (
    <div className="rounded-2xl bg-[var(--bg-soft)] px-4 py-3">
      <div className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">{v}</div>
      <div className="mt-1 text-[10px] uppercase tracking-[0.14em] text-[var(--ink-faint)]">{l}</div>
      {note && <div className="mt-1 text-[10px] text-[var(--ink-soft)]">{note}</div>}
    </div>
  )
}

function Bars({ points, max, label }: { points: { d: string; v: number }[]; max: number; label: string }) {
  if (!points.length) return null
  return (
    <div className="mt-4" role="img" aria-label={label}>
      <div className="flex h-16 items-end gap-1">
        {points.map((p) => (
          <div key={p.d} title={`${p.d}: ${p.v}`} className="flex-1 rounded-t" style={{ background: 'var(--gold)', opacity: 0.75, height: `${Math.max(4, (100 * p.v) / (max || 1))}%` }} />
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-[var(--ink-faint)]">
        <span>{points[0].d.slice(5)}</span>
        <span>{points[points.length - 1].d.slice(5)}</span>
      </div>
    </div>
  )
}

function Card({ title, sub, children, empty, asOf, source }: { title: string; sub: string; children?: React.ReactNode; empty?: string; asOf?: string; source?: SourceKey }) {
  return (
    <section className={CARD}>
      <h3 className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">{title}</h3>
      <p className="text-xs text-[var(--ink-soft)]">{sub}</p>
      {source && (
        <a href={SOURCES[source].url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.14em] text-[var(--ink-faint)] underline-offset-2 hover:underline">From {SOURCES[source].name} <span aria-hidden="true">↗</span></a>
      )}
      {asOf && <p className="text-[10px] text-[var(--ink-faint)]">as of {asOf}</p>}
      {empty ? <p className="mt-4 rounded-xl bg-[var(--bg-soft)] px-4 py-3 text-xs text-[var(--ink-soft)]">{empty}</p> : <div className="mt-4">{children}</div>}
    </section>
  )
}

const last = <T,>(a: T[], k: number) => a.slice(Math.max(0, a.length - k))

export function SystemsPanel({ companyId }: { companyId: CompanyId }) {
  const { sys } = useSheet()
  const outlet = OUTLET[companyId]
  const by = (tab: string) => (sys[tab] ?? []).filter((r) => outletKey(r.outlet) === companyId).sort((a, b) => a.date_ist.localeCompare(b.date_ist))
  const m = useMemo(() => ({
    walk: by('SysWalkinDaily'),
    fb: by('SysFeedbackDaily'),
    att: by('SysAttendanceDaily'),
    svc: by('SysServiceDaily'),
    snap: (sys.SysSnapshot ?? []).filter((r) => outletKey(r.outlet) === companyId),
    stamp: Object.values(sys).flat().map((r) => r.captured_at_ist).filter(Boolean).sort().pop(),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [sys, companyId])

  if (!outlet)
    return <p className={`${CARD} text-sm`}>Group systems (walk-in, attendance, service reports) do not cover this business yet.</p>

  const w14 = last(m.walk, 14)
  const walkTotal = sum(m.walk, 'guests')
  const repeat = sum(m.walk, 'repeat_guests')
  const src = [['Walk-in', 'src_walkin'], ['District', 'src_district'], ['EazyDiner', 'src_eazydiner'], ['Dineout', 'src_dineout'], ['Other / unknown', 'src_other']].map(([l, c]) => [l, sum(m.walk, c)] as const).filter(([, v]) => v > 0)
  const fbN = sum(m.fb, 'responses')
  const fbAvg = fbN ? m.fb.reduce((t, r) => t + n(r.avg_rating) * n(r.responses), 0) / fbN : 0
  const a14 = last(m.att, 14)
  const a7 = last(m.att, 7)
  const attRate = pct(sum(a7, 'present'), sum(a7, 'staff_total'))
  const today = istToday()
  const svcDone = m.svc.filter((r) => r.date_ist < today && n(r.awaiting) === 0 && n(r.submitted) + n(r.missed) > 0)
  const s7 = last(svcDone, 7)
  const s14 = last(svcDone, 14)
  const done7 = pct(sum(s7, 'submitted'), sum(s7, 'reports_scheduled'))
  const snap = (sysName: string) => m.snap.filter((r) => r.system === sysName)
  // When each card's figures were last fetched from their own app, so an old number says so.
  const asOf = (rows: SheetRow[]) => rows.map((r) => r.captured_at_ist).filter(Boolean).sort().pop()

  return (
    <div className="space-y-6">
      <p className="text-xs text-[var(--ink-soft)]">
        Daily counts from the group's walk-in, attendance and service apps for <b>{outlet}</b>. No guest or staff names or phone numbers appear here.
        {m.stamp ? ` Last captured ${m.stamp}.` : ''}
      </p>
      {isEmbassyRestaurant(companyId) && !m.att.length && !m.svc.length && !m.walk.length && <p className="text-xs text-[var(--crimson)]">{splitNote('Each group app')}</p>}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Walk-in guests" source="leads" sub="Guest check-ins from the walk-in leads app" asOf={asOf(m.walk)} empty={m.walk.length ? undefined : 'No walk-in data in the sheet yet.'}>
          <div className="grid grid-cols-3 gap-3">
            <Stat v={String(walkTotal)} l="Guests recorded" />
            <Stat v={String(sum(w14, 'guests'))} l="Last 14 active days" />
            <Stat v={pct(repeat, walkTotal) === null ? '—' : `${pct(repeat, walkTotal)}%`} l="Repeat guests" />
          </div>
          <Bars points={w14.map((r) => ({ d: r.date_ist, v: n(r.guests) }))} max={Math.max(...w14.map((r) => n(r.guests)), 1)} label="Guests per active day" />
          <ul className="mt-3 space-y-1 text-xs text-[var(--ink-soft)]">
            {src.map(([l, v]) => (
              <li key={l} className="flex justify-between"><span>{l}</span><span>{v} ({pct(v, walkTotal)}%)</span></li>
            ))}
          </ul>
        </Card>

        <Card title="Guest feedback" source="leads" sub="Ratings from the feedback form" asOf={asOf(m.fb)} empty={m.fb.length ? undefined : 'No feedback responses recorded for this outlet yet.'}>
          <div className="grid grid-cols-2 gap-3">
            <Stat v={String(fbN)} l="Responses" />
            <Stat v={`${fbAvg.toFixed(1)} / 5`} l="Average rating" />
          </div>
          <p className="mt-3 text-[10px] text-[var(--ink-faint)]">Small sample: treat the average as a hint, not a trend.</p>
        </Card>

        <Card title="Staff attendance" source="geo" sub="Clock-ins from GeoAttend" asOf={asOf(m.att)} empty={m.att.length ? undefined : outlet === 'Basque' ? 'Basque has no outlet in GeoAttend yet, so there is no attendance data.' : 'No attendance data in the sheet yet.'}>
          <div className="grid grid-cols-3 gap-3">
            <Stat v={a7.length ? String(n(a7[a7.length - 1].staff_total)) : '—'} l="Staff on roster" />
            <Stat v={a7.length ? String(n(a7[a7.length - 1].present)) : '—'} l={`Present ${a7.length ? a7[a7.length - 1].date_ist.slice(5) : ''}`} />
            <Stat v={attRate === null ? '—' : `${attRate}%`} l="7-day attendance" />
          </div>
          <Bars points={a14.map((r) => ({ d: r.date_ist, v: n(r.present) }))} max={Math.max(...a14.map((r) => n(r.staff_total)), 1)} label="Staff present per day" />
          <ul className="mt-3 space-y-1 text-xs text-[var(--ink-soft)]">
            {a7.length > 0 && (
              <li className="flex justify-between"><span>not marked on {a7[a7.length - 1].date_ist.slice(5)} (no clock-in)</span><span>{String(a7[a7.length - 1].absent ?? '').trim() === '' ? '—' : n(a7[a7.length - 1].absent)}</span></li>
            )}
            {snap('attendance').map((r) => (<li key={r.metric} className="flex justify-between"><span>{r.metric.replace(/_/g, ' ')}</span><span>{r.value}</span></li>))}
          </ul>
        </Card>

        <Card title="Service reports" source="service" sub="Manager reports from the service app" asOf={asOf(m.svc)} empty={m.svc.length ? undefined : 'No service-report data in the sheet yet.'}>
          <div className="grid grid-cols-3 gap-3">
            <Stat v={done7 === null ? '—' : `${done7}%`} l="Completed, last 7 days" />
            <Stat v={String(sum(s7, 'submitted'))} l="Submitted" />
            <Stat v={String(sum(s7, 'missed'))} l="Missed" />
          </div>
          <p className="mt-3 text-[10px] text-[var(--ink-faint)]">Closed days only. Days with reports still open (due by 6 AM next day) are left out.</p>
          <Bars points={s14.map((r) => ({ d: r.date_ist, v: n(r.completion_pct) }))} max={100} label="Completion percent per day" />
          <ul className="mt-3 space-y-1 text-xs text-[var(--ink-soft)]">
            {snap('service').map((r) => (<li key={r.metric} className="flex justify-between"><span>{r.metric.replace(/_/g, ' ')}</span><span>{r.value === '' ? 'none recorded' : r.value}</span></li>))}
          </ul>
        </Card>
      </div>
    </div>
  )
}
