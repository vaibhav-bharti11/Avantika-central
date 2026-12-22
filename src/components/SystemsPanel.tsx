import { useMemo } from 'react'
import { SOURCES } from '../data/sources'
import type { SourceKey } from '../data/sources'
import type { CompanyId } from '../data/types'
import { isEmbassyRestaurant, outletKey, splitNote } from '../data/feeds'
import type { OutletFilter, OutletKey } from '../data/feeds'
import type { SheetRow } from '../data/sheet'
import { istToday } from '../data/sheet'
import { useSheet } from '../context/SheetContext'
import { useLeadsCentral } from '../hooks/useLeadsCentral'
import { leadOutletKey, sumDays } from '../data/leadsCentral'
import { leadsSentence, leadsVerdict } from '../data/leadsSource'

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

export function SystemsPanel({ companyId, range, walkRange }: { companyId: CompanyId; range?: { start: string; end: string; when: string }; /** The calendar window Know Your Customer reads, so the walk-in card and that card cannot differ by the 6 AM business-date turnover. */ walkRange?: { start: string; end: string } }) {
  const { sys } = useSheet()
  const outlet = OUTLET[companyId]
  // Scoped to the dates on screen. The tab is a backfill that stopped in early December, so summing it
  // without a window showed an all-time figure as if it were this week's.
  const all = (tab: string) => (sys[tab] ?? []).filter((r) => outletKey(r.outlet) === companyId)
  const by = (tab: string) => all(tab)
    .filter((r) => !range || ((r.date_ist ?? '') >= range.start && (r.date_ist ?? '') <= range.end))
    .sort((a, b) => a.date_ist.localeCompare(b.date_ist))
  const lastWalkAnyDay = all('SysWalkinDaily').reduce((a, r) => ((r.date_ist ?? '') > a ? r.date_ist : a), '')
  const m = useMemo(() => ({
    walk: by('SysWalkinDaily'),
    fb: by('SysFeedbackDaily'),
    att: by('SysAttendanceDaily'),
    svc: by('SysServiceDaily'),
    snap: (sys.SysSnapshot ?? []).filter((r) => outletKey(r.outlet) === companyId),
    stamp: Object.values(sys).flat().map((r) => r.captured_at_ist).filter(Boolean).sort().pop(),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [sys, companyId])
  // The walk-in figures read the app's own day rows for the window on screen, through the same helper
  // and the same window Know Your Customer reads, so the two cards cannot show two totals for one
  // window. The dashboard's copy of the walk-in tab answers only for what the app does not report.
  const walk = walkRange ?? range
  const { snapshot, state: leadsState } = useLeadsCentral(walk?.start ?? '', walk?.end ?? '')

  if (!outlet)
    return <p className={`${CARD} text-sm`}>Group systems (walk-in, attendance, service reports) do not cover this business yet.</p>

  const win = walk ? `${walk.start} to ${walk.end}` : 'the dates on screen'
  const appOutlet = companyId as OutletFilter
  // Guests, check-ins and repeat guests are three different measures and each keeps its own name.
  // A null means the app reported nothing for that key; it is never drawn as a zero.
  const appGuests = sumDays(snapshot, appOutlet, 'walkin_guests')
  const appWalkins = sumDays(snapshot, appOutlet, 'walkins')
  const appRepeat = sumDays(snapshot, appOutlet, 'repeat_guests')
  // The tab's column names are the trap: "guests" holds the check-in count and "pax_total" holds
  // the guests. Swapping them makes a dead app tell two cards two stories about one stale tab.
  const sheetGuests = m.walk.length ? sum(m.walk, 'pax_total') : null
  const sheetCheckins = m.walk.length ? sum(m.walk, 'guests') : null
  const fromTab = appGuests === null && sheetGuests !== null
  const guestsShown = appGuests ?? sheetGuests
  const checkinsShown = appWalkins ?? sheetCheckins
  const src = [['Walk-in', 'src_walkin'], ['District', 'src_district'], ['EazyDiner', 'src_eazydiner'], ['Dineout', 'src_dineout'], ['Other / unknown', 'src_other']].map(([l, c]) => [l, sum(m.walk, c)] as const).filter(([, v]) => v > 0)
  const appDays = (snapshot?.days ?? []).filter((d) => leadOutletKey(d.outlet) === (companyId as OutletKey) && typeof d.metrics.walkin_guests === 'number')
  const verdict = leadsVerdict(leadsState, m.walk.length)
  const istStamp = (iso?: string) => {
    if (!iso) return undefined
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return undefined
    return d.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false })
  }
  const fbN = sum(m.fb, 'responses')
  const fbAvg = fbN ? m.fb.reduce((t, r) => t + n(r.avg_rating) * n(r.responses), 0) / fbN : 0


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
        <Card title="Walk-in guests" source="leads" sub={`Guests the walk-in app counted at the door, ${win}.`}
          asOf={istStamp(snapshot?.generatedAt) ?? asOf(m.walk)}
          empty={verdict === 'not_answering'
            ? `${leadsSentence(verdict)} No figure is shown for ${win} rather than a zero.`
            : appGuests !== null || sheetGuests !== null ? undefined : lastWalkAnyDay
              ? `Neither the walk-in app nor the dashboard's copy of the walk-in tab reports guests for ${outlet} in ${win}. The tab's last row for this outlet is ${lastWalkAnyDay}.`
              : `Neither the walk-in app nor the dashboard's copy of the walk-in tab reports guests for ${outlet} in ${win}.`}>
          <div className="grid grid-cols-3 gap-3">
            <Stat v={guestsShown === null ? '—' : String(guestsShown)} l={`Guests, ${win}`} note={fromTab ? "From the dashboard's copy of the walk-in tab; the app is not reporting guests for this window." : undefined} />
            <Stat v={checkinsShown === null ? '—' : String(checkinsShown)} l={`Check-ins, ${win}`} note={fromTab ? 'Also from the tab copy.' : 'One check-in can bring more than one guest.'} />
            <Stat v={appRepeat === null ? '—' : appGuests ? `${appRepeat} (${pct(appRepeat, appGuests)}%)` : String(appRepeat)} l={`Repeat guests, ${win}`} />
          </div>
          {appDays.length > 0 && <Bars points={appDays.map((d) => ({ d: d.date, v: Number(d.metrics.walkin_guests) }))} max={Math.max(...appDays.map((d) => Number(d.metrics.walkin_guests)), 1)} label={`Guests per day, ${win}`} />}
          {fromTab && (
            <p className="mt-3 text-xs text-[var(--ink-soft)]">The app reports no guests for this window. The dashboard&rsquo;s copy of the walk-in tab holds {sheetGuests} guests across {sheetCheckins} check-ins for {win}.</p>
          )}
          {src.length > 0 ? (
            <>
              <p className="mt-3 text-[10px] uppercase tracking-[0.14em] text-[var(--ink-faint)]">Channel split from the dashboard's copy of the walk-in tab, {win}</p>
              <ul className="mt-1 space-y-1 text-xs text-[var(--ink-soft)]">
                {src.map(([l, v]) => (
                  <li key={l} className="flex justify-between"><span>{l}</span><span>{v} ({pct(v, sum(m.walk, 'src_walkin') + sum(m.walk, 'src_district') + sum(m.walk, 'src_eazydiner') + sum(m.walk, 'src_dineout') + sum(m.walk, 'src_other'))}%)</span></li>
                ))}
              </ul>
            </>
          ) : (
            <p className="mt-3 text-xs text-[var(--ink-soft)]">{m.walk.length
              ? `The walk-in app does not report a channel split, and the dashboard's copy of the walk-in tab carries no source column for these check-ins: ${sheetCheckins} check-ins for ${win} have no channel recorded.`
              : `The walk-in app does not report a channel split, and the dashboard's copy of the walk-in tab holds no ${outlet} row for ${win}.`}</p>
          )}
        </Card>

        <Card title="Guest feedback" source="leads" sub="Ratings from the feedback form" asOf={asOf(m.fb)} empty={m.fb.length ? undefined : 'No feedback responses recorded for this outlet yet.'}>
          <div className="grid grid-cols-2 gap-3">
            <Stat v={String(fbN)} l="Responses" />
            <Stat v={`${fbAvg.toFixed(1)} / 5`} l="Average rating" />
          </div>
          <p className="mt-3 text-[10px] text-[var(--ink-faint)]">Small sample: treat the average as a hint, not a trend.</p>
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
