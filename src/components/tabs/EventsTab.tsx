import { useState } from 'react'
import { OUTLET_LIST, addDays, amount, inr, outletKey, outletLabel, shortDate } from '../../data/feeds'
import { Card, Empty, LABEL, NoData, Table } from '../ui'
import type { TabProps } from './GroupTab'

const color = (v: string) => OUTLET_LIST.find((o) => o.key === outletKey(v))?.color ?? 'var(--ink-faint)'

function monthGrid(month: string): (string | null)[] {
  const [y, m] = month.split('-').map(Number)
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7
  const n = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return [...Array<null>(lead).fill(null), ...Array.from({ length: n }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`)]
}

/**
 * Section 18: events is its own section and holds only the calendar.
 *
 * The calendar is entered in the manager app, so this reads that app's own database through
 * /api/events. Until the manager app ships the table (docs/integrations/manager-events-contract.md)
 * there is no source, so the block says No data and no night is ever called empty.
 */
export function EventsTab({ feeds, outlet, today }: TabProps) {
  const [month, setMonth] = useState(today.slice(0, 7))
  const [night, setNight] = useState<string | null>(null)
  const events = outlet === 'all' ? feeds.events.rows : feeds.events.rows.filter((r) => outletKey(r.outlet_id) === outlet)
  const state = feeds.events.state
  const answered = state === 'ok'
  const unsourced = state === 'not_configured' || state === 'no_tab'
  const down = state === 'error'
  const open = night ? events.filter((e) => e.date === night) : []
  const shift = (n: number) => { setMonth(addDays(`${month}-15`, n * 30).slice(0, 7)); setNight(null) }
  const monthName = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${month}-01T00:00:00Z`))

  return (
    <Card
      title="Events calendar"
      source="service"
      sub="One dot per event, coloured by outlet. Tap a night for detail."
      right={
        <div className="flex items-center gap-2 text-xs text-[var(--ink)]">
          <button type="button" aria-label="Previous month" onClick={() => shift(-1)} className="h-10 w-10 rounded-xl border border-[var(--line)]">‹</button>
          <span className="min-w-[7.5rem] text-center">{monthName}</span>
          <button type="button" aria-label="Next month" onClick={() => shift(1)} className="h-10 w-10 rounded-xl border border-[var(--line)]">›</button>
        </div>
      }
    >
      {unsourced && (
        <div className="mb-3">
          <NoData>
            The events calendar is entered in the manager app, which does not hold one yet. This block shows the
            calendar the moment that app publishes it; nothing here is a month with no events.
          </NoData>
        </div>
      )}
      {down && <div className="mb-3"><Empty>The events source is not answering right now, so no night can be called empty.</Empty></div>}
      <div className="grid grid-cols-7 gap-1">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <div key={d} className={`text-center ${LABEL}`}>{d}</div>)}
        {monthGrid(month).map((d, i) =>
          d ? (
            <button
              key={d}
              type="button"
              onClick={() => setNight(d)}
              aria-label={answered ? `${shortDate(d)}: ${events.filter((e) => e.date === d).length} events` : shortDate(d)}
              className={`flex min-h-[48px] flex-col items-center gap-1 rounded-lg border py-1 text-xs text-[var(--ink)] ${night === d ? 'border-[var(--ink)]' : d === today ? 'border-[var(--gold)]' : 'border-[var(--line)]'}`}
            >
              <span>{Number(d.slice(8))}</span>
              <span className="flex flex-wrap justify-center gap-0.5">
                {answered && events.filter((e) => e.date === d).map((e, k) => (
                  <i key={k} className={`h-1.5 w-1.5 rounded-full ${/^cancelled$/i.test((e.status ?? '').trim()) ? 'opacity-40' : ''}`} style={{ background: color(e.outlet_id) }} />
                ))}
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
          ) : answered ? (
            <Empty>No event on this night.</Empty>
          ) : unsourced ? (
            <div className="min-h-[96px]"><NoData /></div>
          ) : (
            <Empty>The events source is not answering right now, so this night is unknown.</Empty>
          )}
        </div>
      )}
    </Card>
  )
}
