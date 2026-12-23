import { useState } from 'react'
import type { CompanyId } from '../data/types'
import { outletFor } from '../data/sheet'
import { KPI_DEFAULTS, kpiBounds } from '../data/kpiTargets'
import type { KpiKey } from '../data/kpiTargets'
import { saveKpiTarget, useKpiTargets } from '../hooks/useKpiTargets'
import { Card, Empty, FeedDown, LABEL, NoData, SERIF } from './ui'
import { PANEL } from './Tiles'
import { useLeadsCentral } from '../hooks/useLeadsCentral'
import { useFeeds } from '../hooks/useFeeds'
import { useSheet } from '../context/SheetContext'
import { lastDayValue, leadRowFor, leadValue, sharePct, sumDays } from '../data/leadsCentral'
import { leadsSentence, leadsVerdict } from '../data/leadsSource'
import { OUTLET_LIST, forOutlet, outletKey } from '../data/feeds'
import type { OutletFilter } from '../data/feeds'

// Section 19: the section is Know Your Customer and it opens on the customers, not on a lock.
const SUBTABS = [{ key: 'customers', label: 'Customers' }, { key: 'targets', label: 'Target setting' }] as const
type Sub = (typeof SUBTABS)[number]['key']

const ROWS: { key: KpiKey; title: string; unit: '%' | '★'; help: string }[] = [
  { key: 'customer_info_pct', title: 'Customer info collected', unit: '%', help: 'Share of bills that should have a guest phone number collected.' },
  { key: 'feedbacks_pct', title: 'In-house feedbacks', unit: '%', help: 'Share of bills that should have a guest feedback response.' },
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

const n = (v: number) => v.toLocaleString('en-IN')

/**
 * One figure with its own honest empty state. A key the feed does not carry yet is No data with the
 * reason; a key that is present and zero shows a real zero.
 */
function Figure({ label, value, note, missing, wide }: { label: string; value: string | null; note?: string; missing: string; wide?: boolean }) {
  return (
    <section className={`${PANEL} ${wide ? 'sm:col-span-2' : ''} p-5`}>
      <p className={LABEL}>{label}</p>
      {value === null ? (
        <div className="mt-2"><NoData>{missing}</NoData></div>
      ) : (
        <>
          <p className={`${SERIF} mt-1 text-4xl font-bold tabular-nums text-[var(--ink)]`}>{value}</p>
          {note && <p className="mt-1 text-[11px] text-[var(--ink-soft)]">{note}</p>}
        </>
      )}
    </section>
  )
}

/**
 * Section 19. Every figure is the walk-in leads app's own range figure for this outlet, never a sum of
 * daily rows and never a sum of the outlet rows. The app is on contract 1 in production, so the repeat
 * and loyalty figures show No data until its next deploy rather than a zero that would read as none.
 */
function Customers({ companyId, from, to }: { companyId: CompanyId; from: string; to: string }) {
  const outlet: OutletFilter = companyId
  const feeds = useFeeds()
  const { sys } = useSheet()
  const { snapshot, state } = useLeadsCentral(from, to)
  const row = leadRowFor(snapshot, outlet)
  const held = forOutlet(feeds.leads.rows, outlet).filter((r) => (r.date ?? '') >= from && (r.date ?? '') <= to)
  // The daily walk-in totals the Operations tab already shows: guests on the door, and the source each
  // was captured with. Same tab, same window, so the two screens cannot quote different guest counts
  // for the same days. The app's own snapshot stays the source for what only it holds.
  const walk = (sys.SysWalkinDaily ?? [])
    .filter((r) => outletKey(r.outlet) === outlet && (r.date_ist ?? '') >= from && (r.date_ist ?? '') <= to)
  // The tab's column names are the trap: "guests" holds the check-in count and "pax_total" holds
  // the guests. Reading them the other way round makes a dead app tell two cards two stories.
  const sheetGuests = walk.length ? walk.reduce((t, r) => t + Number(r.pax_total ?? 0), 0) : null
  const sheetCheckins = walk.length ? walk.reduce((t, r) => t + Number(r.guests ?? 0), 0) : null
  const SHEET_SOURCES: { key: string; label: string }[] = [
    { key: 'src_walkin', label: 'Walk-in' }, { key: 'src_eazydiner', label: 'EazyDiner' },
    { key: 'src_district', label: 'District' }, { key: 'src_dineout', label: 'Dineout' },
    { key: 'src_swiggy', label: 'Swiggy' }, { key: 'src_zomato', label: 'Zomato' },
    { key: 'src_calls', label: 'Calls' }, { key: 'src_other', label: 'Other' },
  ]
  const appVisited = leadValue(row, 'customer_numbers_collected')
  // A check-in the dashboard holds is a guest it counted, so the sheet's row count stands in when the
  // app reports no figure for the window. It is never a zero and never a guess.
  // Customers visited is the door count the Operations tab shows. Customer info collected is the app's
  // own figure and is shown as its own line, so the two numbers are never confused for each other.
  // The app publishes guests per day and not in its totals aggregate, so the window's guests are the
  // sum of its day rows. That is the number the Operations tab shows, and the number a reader means by
  // customers visited. Customer info collected stays the app's own separate figure.
  const appGuests = sumDays(snapshot, outlet, 'walkin_guests')
  const visited = appGuests ?? sheetGuests ?? appVisited ?? (held.length ? held.length : null)
  // Repeat guests is the same measure the Operations card shows; where the app does not report it, the
  // tab's own repeat_guests answers for the same window rather than this screen saying No data while
  // another shows a percentage for the same days.
  const repeat = sumDays(snapshot, outlet, 'repeat_guests') ?? leadValue(row, 'repeat_customers')
    ?? (walk.length ? walk.reduce((t, r) => t + Number(r.repeat_guests ?? 0), 0) : null)
  // Loyalty is a running total the app publishes on day rows only; the totals row is null for it. So the
  // window's figure is the last day that reported one, with that date named, exactly as sales is read.
  const loyaltyLast = lastDayValue(snapshot, outlet, 'loyalty_members_total')
  const loyalty = loyaltyLast ? loyaltyLast.value : null
  const named = leadValue(row, 'customers_named')
  const onFile = leadValue(row, 'customer_numbers_collected_running')
  // One rule on every surface: the leads app answers first, and where it does not report a key the
  // dashboard's own copy of the leads sheet answers for the same window. Two screens cannot disagree
  // about the same guest because one of them asked a different endpoint.
  // The channel block names every source the app offers, one row each. The app is on contract 1 and
  // publishes no source breakdown, so most rows say No data with the reason rather than a zero; the
  // check-ins the app counted but did not attribute are carried in the Other (incl. walk-in) row, which
  // is what they are. Nothing here invents a split.
  const sheetCol = (col: string) => (walk.length ? walk.reduce((t, r) => t + Number(r[col] ?? 0), 0) : null)
  const CHANNELS: { label: string; app: Parameters<typeof leadValue>[1]; sheet: string }[] = [
    { label: 'Walk-in', app: 'source_walkin', sheet: 'src_walkin' },
    { label: 'EazyDiner', app: 'source_eazydiner', sheet: 'src_eazydiner' },
    { label: 'Swiggy', app: 'source_swiggy', sheet: 'src_swiggy' },
    { label: 'District', app: 'source_district', sheet: 'src_district' },
    { label: 'Zomato', app: 'source_zomato', sheet: 'src_zomato' },
    { label: 'Calls', app: 'source_calls', sheet: 'src_calls' },
    { label: 'Dineout', app: 'source_dineout', sheet: 'src_dineout' },
  ]
  const channelRows = CHANNELS.map(({ label, app, sheet }) => {
    const fromApp = leadValue(row, app)
    const fromSheet = sheetCol(sheet)
    const counted = fromApp ?? (fromSheet !== null && fromSheet > 0 ? fromSheet : null)
    return { label, count: counted, why: counted === null ? 'No data: the app reports no channel for this window, and the tab copy carries no source column.' : undefined }
  })
  // The brief names Meta and Google among the sources. Neither has a collector on this dashboard, so
  // they appear as rows that say so rather than being left out of the list.
  channelRows.push({ label: 'Meta', count: null, why: 'No data: no Meta feedback source is connected for this window.' })
  channelRows.push({ label: 'Google', count: null, why: 'No data: no Google review or feedback source is connected for this window.' })
  const appOther = leadValue(row, 'source_other')
  const sheetOther = sheetCol('src_other')
  const otherCount = appOther ?? (sheetOther !== null && sheetOther > 0 ? sheetOther : null)
  const unattributed = otherCount === null ? sheetCheckins : null
  if (otherCount !== null) channelRows.push({ label: 'Other', count: otherCount, why: undefined })
  else channelRows.push({ label: 'Other (incl. walk-in)', count: unattributed, why: unattributed === null ? 'No data: the app reports no channel for this window, and the tab copy carries no source column.' : undefined })
  const sources = channelRows.filter((r) => r.count !== null).map((r) => ({ label: r.label, count: r.count as number }))
  const known = sources
  const bucketTotal = known.length ? known.reduce((t, s) => t + (s.count ?? 0), 0) : null
  // Whether the guest figure itself came from the tab copy, not whether the channel block has rows:
  // the channel block always has rows now, so keying off it made the card deny the app while showing
  // the app's own number.
  const fromSheet = appGuests === null && sheetGuests !== null
  const where = OUTLET_LIST.find((o) => o.key === outlet)?.label ?? 'the group'
  const verdict = leadsVerdict(state, walk.length)

  // The same source answers on Operations and Brand Health through the sheet copy. This section must
  // not call it dead on its own: when the app does not answer, it counts what the dashboard holds and
  // says so, and leaves the two figures that live only in the app blank rather than zero.
  if (state === 'not_configured' || state === 'error') {
    // Count the walk tab, not the Leads tab: the verdict is computed from the walk tab, so this test
    // must use the same rows or the card can call a live source dead.
    if (!walk.length) {
      return (
        <Card title="Customers" sub={`${where}, ${from} to ${to}.`} source="leads">
          <FeedDown label={verdict === 'not_connected' ? 'Source not connected' : 'Source not answering'}>
            {leadsSentence(verdict)} Neither it nor the dashboard&rsquo;s own copy of the walk-in tab holds a check-in
            for this window, so there is no customer figure to show.
          </FeedDown>
        </Card>
      )
    }
    // Counted from the same tab, in the same columns, as the Operations card: guests from pax_total
    // and check-ins from guests. One copy of one tab cannot say two things on two cards.
    const bySource = SHEET_SOURCES
      .map(({ key, label }) => ({ label, count: walk.reduce((t, r) => t + Number(r[key] ?? 0), 0) }))
      .filter((s) => s.count > 0)
      .sort((a, b) => b.count - a.count)
    return (
      <Card title="Customers" sub={`${where}, ${from} to ${to}.`} source="leads">
        <p className="mb-3 text-xs text-[var(--ink-soft)]">
          {leadsSentence(verdict)}{' '}
          These figures are counted from the dashboard&rsquo;s own copy of the walk-in tab for {from} to {to}:{' '}
          <b className="text-[var(--ink)]">{(sheetGuests ?? 0).toLocaleString('en-IN')}</b> guests across{' '}
          <b className="text-[var(--ink)]">{(sheetCheckins ?? 0).toLocaleString('en-IN')}</b> check-ins. Repeat customers, loyalty members and named guests live only in the app, so they are blank here rather than zero.
        </p>
        <ul className="space-y-1 text-xs text-[var(--ink)]">
          {bySource.map(({ label, count }) => (
            <li key={label} className="flex items-center justify-between gap-3"><span>{label}</span><span className="tabular-nums">{count.toLocaleString('en-IN')}</span></li>
          ))}
        </ul>
      </Card>
    )
  }
  if (state === 'loading' && !snapshot) return <p className="text-sm text-[var(--ink-soft)]">Reading the walk-in leads app…</p>

  const later = 'The leads app is on its first contract in production, so this figure arrives with its next deploy.'

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Figure
          label={`Customers visited, ${from} to ${to}`}
          value={visited === null ? null : n(visited)}
          note={visited === null ? 'Distinct guests checked in.' : fromSheet ? `${n(visited)} guests in the dashboard's copy of the walk-in tab, from ${n(sheetCheckins ?? 0)} check-ins. The app reports no customer figure for this window.` : named === null ? 'Distinct guests checked in, from the walk-in leads app.' : `${n(named)} of them named, ${n(visited)} distinct in the window.`}
          missing="The leads app is not reporting customers for this window yet."
        />
        <Figure
          label="Repeat customers"
          value={repeat === null ? null : `${n(repeat)}${sharePct(repeat, visited) === null ? '' : ` (${Math.round(sharePct(repeat, visited) as number)}%)`}`}
          note={repeat === null || visited === null ? 'Guests with two or more visits inside this window.' : `${n(repeat)} of ${n(visited)} guests in the window: guests with two or more visits inside it.`}
          missing={later}
        />
        <Figure
          label="Loyalty members"
          value={loyalty === null ? null : n(loyalty)}
          note={loyaltyLast === null
            ? undefined
            : `Members on the loyalty roster, as of ${loyaltyLast.date}, the last day that reported one. The count of members holding a name, a number and a birth date arrives with the leads app's next deploy.`}
          missing={snapshot === null ? later : `The app has no loyalty row for this outlet in ${from} to ${to}, so there is no member count to show.`}
        />
        <Figure
          label="Customer info collected"
          value={appVisited === null ? null : n(appVisited)}
          note="Check-ins in this window where the app captured the guest's details. The restaurant cards show this same figure."
          missing="The leads app is not reporting collected details for this window yet."
        />
        <Figure
          label="Guests on file up to now"
          value={onFile === null ? null : n(onFile)}
          note="Everyone the group holds a number for, up to the end of this window."
          missing={later}
        />
      </div>

      <Card
        title="Where customers come from"
        sub={`Every check-in in the window, by the source it was captured with, ${from} to ${to}.`}
        source="leads"
      >
        <ul className="space-y-2">
          {channelRows.map((r) => {
            const share = r.count === null ? null : sharePct(r.count, bucketTotal)
            return (
              <li key={r.label} className="flex items-center gap-3">
                <span className="w-40 shrink-0 text-xs text-[var(--ink)]">{r.label}</span>
                {r.count === null ? (
                  <span className="flex-1 text-xs text-[var(--ink-soft)]">{r.why}</span>
                ) : (
                  <>
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--bg-soft)]">
                      <span className="block h-2 rounded-full bg-[var(--gold)]" style={{ width: `${share ?? 0}%` }} />
                    </span>
                    <span className="w-24 shrink-0 text-right text-xs tabular-nums text-[var(--ink-soft)]">
                      {n(r.count)}{share === null ? '' : ` · ${Math.round(share)}%`}
                    </span>
                  </>
                )}
              </li>
            )
          })}
        </ul>
        <p className="mt-3 text-[10px] text-[var(--ink-soft)]">
          The app counts the guests who came in but records no channel for them, so the check-ins it counted sit in
          Other (incl. walk-in) rather than in a split. A source says No data when neither the app nor the tab copy
          carries a channel for this window; it never shows a zero for one that simply was not recorded.
        </p>
      </Card>
    </div>
  )
}

/** Know Your Customer: the customers the group has met, and the targets the Overview scorecard is judged against. */
export function KnowYourCustomer({ companyId, from, to }: { companyId: CompanyId; from: string; to: string }) {
  const [sub, setSub] = useState<Sub>('customers')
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

      {sub === 'customers' && <Customers companyId={companyId} from={from} to={to} />}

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
