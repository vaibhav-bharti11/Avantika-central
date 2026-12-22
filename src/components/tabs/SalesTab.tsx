import { useState } from 'react'
import { useSheet } from '../../context/SheetContext'
import { summarize } from '../../data/sheet'
import { CHANNELS, OUTLET_LIST, addDays, amount, channelOf, firstSeen, forOutlet, inr, lastDays, outletKey, outletLabel, shortDate } from '../../data/feeds'
import { Card, Empty, LABEL, Lines, Phase2Lock, Stat, Stats, Table, feedGap } from '../ui'
import type { TabProps } from './GroupTab'

const color = (v: string) => OUTLET_LIST.find((o) => o.key === outletKey(v))?.color ?? 'var(--ink-faint)'

function monthGrid(month: string): (string | null)[] {
  const [y, m] = month.split('-').map(Number)
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7
  const n = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return [...Array<null>(lead).fill(null), ...Array.from({ length: n }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`)]
}

export function SalesTab({ feeds, outlet, today, range }: TabProps) {
  const { days } = useSheet()
  const [month, setMonth] = useState(today.slice(0, 7))
  const [night, setNight] = useState<string | null>(null)

  // First-seen is worked out across all outlets, so a guest who enquires twice counts once.
  const numbers = forOutlet(firstSeen(feeds.leads.rows), outlet)
  const collected = numbers.filter((r) => r.date >= range.start && r.date <= range.end)
  // A feed that is connected and genuinely empty is a zero; a feed that is not connected is a dash.
  const leadsOk = feeds.leads.state === 'ok'
  const trend = lastDays(today, 14)
  const events = forOutlet(feeds.events.rows, outlet)
  const eventsGap = feedGap(feeds.events)
  // QA-011: only a feed that answered can call a night empty. A source that does not exist takes the
  // lock; one that is not answering says so. Neither is reported as "no event".
  const eventsState = feeds.events.state
  const eventsAnswered = eventsState === 'ok'
  const eventsDown = eventsState === 'error' ? 'The events source is not answering right now, so no night can be called empty.' : undefined
  const open = night ? events.filter((e) => e.date === night) : []
  const till = OUTLET_LIST.find((o) => o.key === outlet)?.financeId
  const noFinance = outlet !== 'all' && !till
  const sale = (p: 'today' | 'this_month') => (noFinance ? null : summarize(days, till, p, today).totalSales)
  // Null is not zero: a day with no orders is a dash, not "0 bills".
  const ordersInRange = noFinance ? null : summarize(days, till, { start: range.start, end: range.end, prevStart: range.start, prevEnd: range.end }, today).orders
  const shift = (n: number) => { setMonth(addDays(`${month}-15`, n * 30).slice(0, 7)); setNight(null) }
  const monthName = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${month}-01T00:00:00Z`))

  return (
    <>
      <Card title="Customer numbers collected" sub={`Distinct phone numbers first seen, ${range.when}.`} empty={feedGap(feeds.leads)}>
        <div className="sm:max-w-xs"><Stat v={leadsOk ? collected.length.toLocaleString('en-IN') : '—'} l={`Customer numbers collected ${range.when}`} note={noFinance ? undefined : ordersInRange == null ? 'for — bills' : `for ${ordersInRange.toLocaleString('en-IN')} bills`} /></div>
        <div className="mt-4 grid gap-6 md:grid-cols-2">
          <Table head={['Outlet', 'Numbers']} rows={OUTLET_LIST.filter((o) => outlet === 'all' || o.key === outlet).map((o) => [o.label, leadsOk ? collected.filter((r) => outletKey(r.outlet_id) === o.key).length : '—'])} />
          <Table head={['Channel', 'Numbers']} rows={CHANNELS.map((c) => [c === 'Other' ? 'Other (incl. walk-in)' : c, leadsOk ? collected.filter((r) => channelOf(r.source) === c).length : '—'])} />
        </div>
        {leadsOk && (
          <>
            <p className={`mt-4 mb-1 ${LABEL}`}>New numbers, last 14 days</p>
            <Lines dates={trend.map(shortDate)} series={[{ label: 'New numbers', color: 'var(--gold)', values: trend.map((d) => numbers.filter((r) => r.date === d).length) }]} />
          </>
        )}
      </Card>

      <Card
        title="Events calendar"
        sub="One dot per event, coloured by outlet. Tap a night for detail."
        right={
          <div className="flex items-center gap-2 text-xs text-[var(--ink)]">
            <button type="button" aria-label="Previous month" onClick={() => shift(-1)} className="h-10 w-10 rounded-xl border border-[var(--line)]">‹</button>
            <span className="min-w-[7.5rem] text-center">{monthName}</span>
            <button type="button" aria-label="Next month" onClick={() => shift(1)} className="h-10 w-10 rounded-xl border border-[var(--line)]">›</button>
          </div>
        }
      >
        {eventsGap && <div className="mb-3"><Empty>{eventsGap}</Empty></div>}
        {eventsDown && <div className="mb-3"><Empty>{eventsDown}</Empty></div>}
        <div className="grid grid-cols-7 gap-1">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <div key={d} className={`text-center ${LABEL}`}>{d}</div>)}
          {monthGrid(month).map((d, i) =>
            d ? (
              <button
                key={d}
                type="button"
                onClick={() => setNight(d)}
                aria-label={eventsAnswered ? `${shortDate(d)}: ${events.filter((e) => e.date === d).length} events` : shortDate(d)}
                className={`flex min-h-[48px] flex-col items-center gap-1 rounded-lg border py-1 text-xs text-[var(--ink)] ${night === d ? 'border-[var(--ink)]' : d === today ? 'border-[var(--gold)]' : 'border-[var(--line)]'}`}
              >
                <span>{Number(d.slice(8))}</span>
                <span className="flex flex-wrap justify-center gap-0.5">
                  {events.filter((e) => e.date === d).map((e, k) => <i key={k} className="h-1.5 w-1.5 rounded-full" style={{ background: color(e.outlet_id) }} />)}
                </span>
              </button>
            ) : <div key={i} />,
          )}
        </div>
        <div className="mt-3 flex flex-wrap gap-3 text-[11px] text-[var(--ink-soft)]">
          {OUTLET_LIST.map((o) => <span key={o.key} className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full" style={{ background: o.color }} />{o.label}</span>)}
        </div>
        {night && (
          <div className="mt-4">
            <p className="mb-1 text-xs font-semibold text-[var(--ink)]">{shortDate(night)}</p>
            {open.length ? (
              <Table head={['Event', 'Outlet', 'Covers', 'Start', 'Value', 'Status']} rows={open.map((e) => [e.event_name || '—', outletLabel(e.outlet_id), e.covers || '—', e.start_time || '—', inr(amount(e.value_inr)), e.status || '—'])} />
            ) : eventsAnswered ? (
              <Empty>No event on this night in the sheet.</Empty>
            ) : eventsState === 'error' ? (
              <Empty>The events source is not answering right now, so this night is unknown.</Empty>
            ) : (
              <div className="min-h-[120px]"><Phase2Lock /></div>
            )}
          </div>
        )}
      </Card>

      <Card title="Sales alongside" sub="Finance sheet, Total Sales including tax.">
        <Stats>
          <Stat v={inr(sale('today'))} l={`Sales ${shortDate(today)}`} note={noFinance ? 'No finance outlet for Embassy Catering' : undefined} />
          <Stat v={inr(sale('this_month'))} l="Sales this month" />
        </Stats>
      </Card>
    </>
  )
}
