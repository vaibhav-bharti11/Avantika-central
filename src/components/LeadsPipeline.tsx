import type { CompanyId, DateRangePreset } from '../data/types'
import { periodFor } from '../data/sheet'
import { useLeadsPipeline } from '../hooks/useLeadsPipeline'
import { useLeadsCentral } from '../hooks/useLeadsCentral'
import { leadOutletKey, leadRowFor, leadValue, sharePct, sourceSplit } from '../data/leadsCentral'
import { FeedDown, NoData } from './ui'

const CARD = 'rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5'

const pct = (v: number | null) => (v === null ? '—' : `${Math.round(v * 100)}%`)

function Tile({ value, label, note }: { value: string; label: string; note?: string }) {
  return (
    <div className="rounded-2xl bg-[var(--bg-soft)] px-4 py-3">
      <div className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">{value}</div>
      <div className="mt-1 text-[10px] uppercase tracking-[0.14em] text-[var(--ink-faint)]">{label}</div>
      {note && <div className="mt-1 text-[10px] text-[var(--ink-soft)]">{note}</div>}
    </div>
  )
}

/**
 * Lead pipeline for the outlet whose leads live in the "boss matrix" workbook.
 * Every figure is a count from the sheet, read live through /api/leads.
 */
export function LeadsPipeline({ companyId, preset, start: startProp, end: endProp }: { companyId: CompanyId; preset: DateRangePreset; start?: string; end?: string }) {
  // The workspace's own boundaries win: a custom range must not be silently replaced by This Month.
  const period = periodFor(preset)
  const start = startProp ?? period.start
  const end = endProp ?? period.end
  const { data, loading, error } = useLeadsPipeline(start, end)
  // The walk-in app is the lead source for every outlet now; the enquiry workbook behind the stage
  // funnel is still only Basque's, so the two are shown as what they are.
  const { snapshot, state: leadsState } = useLeadsCentral(start, end)
  const row = leadRowFor(snapshot, companyId)
  const sources = sourceSplit(row)
  const sourceTotal = sources.some((s) => s.count !== null) ? sources.reduce((t, s) => t + (s.count ?? 0), 0) : null
  const dayRows = (snapshot?.days ?? []).filter((d) => leadOutletKey(d.outlet) === companyId && d.date)
  const busiest = dayRows.length ? dayRows.reduce((a, b) => ((leadValue(b, 'walkins') ?? 0) > (leadValue(a, 'walkins') ?? 0) ? b : a)) : null
  const num = (v: number | null) => (v === null ? '—' : v.toLocaleString('en-IN'))
  const hasWorkbook = companyId === 'basque'

  const maxNature = Math.max(1, ...(data?.byNature ?? []).map((n) => n.count))
  const funnelTop = Math.max(1, ...(data?.funnel ?? []).map((f) => f.count))
  const stamped = data?.generatedAt
    ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }).format(new Date(data.generatedAt))
    : null

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <section className={CARD}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">Leads from the walk-in app</h3>
            <p className="text-xs text-[var(--ink-soft)]">
              {start} to {end}. Every outlet's own figures, from the software the hostess uses at the door.
            </p>
          </div>
          <a href="https://walk-in-leads.antideploy.com/admin" target="_blank" rel="noreferrer" className="text-[10px] uppercase tracking-[0.14em] text-[var(--ink-faint)] underline-offset-2 hover:underline">
            From Walk-in Leads <span aria-hidden="true">↗</span>
          </a>
        </div>
        {leadsState === 'not_configured' || leadsState === 'error' ? (
          <div className="mt-4">
            <FeedDown label={leadsState === 'not_configured' ? 'Source not connected' : 'Source not answering'}>
              {leadsState === 'not_configured'
                ? 'The walk-in leads app is not connected to this dashboard yet, so there are no lead figures for this outlet.'
                : 'The walk-in leads app is not answering right now, so these figures are blank rather than zero.'}
            </FeedDown>
          </div>
        ) : (
          <>
            <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Tile value={num(leadValue(row, 'walkins'))} label="Walk-ins" note="Check-ins at the door" />
              <Tile value={num(leadValue(row, 'walkin_guests'))} label="Guests" note="People on those check-ins" />
              <Tile value={num(leadValue(row, 'reservations'))} label="Reservations" note="Booked ahead" />
              <Tile value={num(leadValue(row, 'repeat_customers'))} label="Repeat customers" note={sharePct(leadValue(row, 'repeat_customers'), leadValue(row, 'customer_numbers_collected')) === null ? 'Two or more visits in this window' : `${Math.round(sharePct(leadValue(row, 'repeat_customers'), leadValue(row, 'customer_numbers_collected')) as number)}% of the customers in this window`} />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Tile value={num(leadValue(row, 'customer_numbers_collected'))} label="Customer info collected" note="Distinct guests in this window" />
              <Tile value={num(leadValue(row, 'feedback_responses'))} label="Feedback responses" note={leadValue(row, 'rating') === null ? 'No average rating yet' : `${(leadValue(row, 'rating') as number).toFixed(1)} ★ average`} />
              <Tile value={num(leadValue(row, 'loyalty_members_new'))} label="Loyalty members joined" note="New in this window" />
              <Tile value={num(leadValue(row, 'loyalty_members_complete'))} label="Loyalty members" note="Name, number and birth date" />
            </div>
            {dayRows.length > 1 && busiest && (
              <p className="mt-3 text-[11px] text-[var(--ink-faint)]">
                {dayRows.length} days with check-ins, busiest {busiest.date} with {num(leadValue(busiest, 'walkins'))}.
              </p>
            )}
            <div className="mt-4">
              <p className="text-[10px] uppercase tracking-[0.14em] text-[var(--ink-faint)]">Where they came from</p>
              <div className="mt-2 space-y-1">
                {sources.filter((s) => s.count !== null && s.count > 0).map((s) => (
                  <div key={s.label} className="flex items-center gap-3 text-xs">
                    <span className="w-24 shrink-0 text-[var(--ink-soft)]">{s.label}</span>
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--bg-soft)]">
                      <span className="block h-2 rounded-full bg-[var(--gold)]" style={{ width: `${sharePct(s.count, sourceTotal) ?? 0}%` }} />
                    </span>
                    <span className="w-16 shrink-0 text-right tabular-nums text-[var(--ink-soft)]">{num(s.count)}</span>
                  </div>
                ))}
                {!sources.some((s) => s.count !== null) && <p className="text-xs text-[var(--ink-soft)]">The app is not reporting sources for this window yet.</p>}
              </div>
            </div>
          </>
        )}
      </section>

      {hasWorkbook && loading && !data && <p className={`${CARD} text-sm text-[var(--ink-soft)]`}>Reading the enquiry workbook…</p>}
      {hasWorkbook && !loading && !data && (
        <p className={`${CARD} text-sm text-[var(--ink-soft)]`}>
          The enquiry workbook could not be read{error ? `: ${error}` : ''}. Nothing is shown rather than a made-up pipeline.
        </p>
      )}
      {!hasWorkbook && (
        <section className={CARD}>
          <h3 className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">Pipeline by stage</h3>
          <div className="mt-3">
            <NoData>
              Enquiry stages are recorded in the enquiry workbook, which only Basque has. The walk-in app records the
              check-in, not a stage, so there is no stage funnel for this outlet rather than an empty one.
            </NoData>
          </div>
        </section>
      )}

      {hasWorkbook && data && (<>
      <section className={CARD}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">Lead pipeline</h3>
            <p className="text-xs text-[var(--ink-soft)]">
              Read live from the lead workbook (Basque), {data.range.from} to {data.range.to}. Enquiry counts, the stages the team
              records, and what converted. Counts only: guest names, phone numbers and email addresses stay in the sheet.
            </p>
          </div>
          <span className="rounded-full border border-[var(--line)] px-3 py-1 text-[10px] uppercase tracking-[0.14em] text-[var(--ink-faint)]">
            {stamped ? `Read ${stamped} IST` : 'Live'}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Tile value={String(data.totals.leads)} label="Leads in range" note={`${data.totals.allTime} in the workbook altogether`} />
          <Tile
            value={pct(data.conversion.total ? data.conversion.contacted / data.conversion.total : null)}
            label="Contact attempted"
            note={`${data.conversion.contacted} of ${data.conversion.total}`}
          />
          <Tile
            value={String(data.funnel.find((f) => f.key === 'interested')?.count ?? 0)}
            label="Interested"
            note="Lead quality or intent says interested, converted included"
          />
          <Tile
            value={`${data.conversion.converted} · ${pct(data.conversion.rate)}`}
            label="Converted"
            note={`of ${data.conversion.total} leads in range`}
          />
        </div>
      </section>

      <section className={CARD}>
        <h3 className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">Volume by nature</h3>
        <p className="text-xs text-[var(--ink-soft)]">Leads per enquiry type, by the date the enquiry came in.</p>
        <div className="mt-4 space-y-2">
          {data.byNature.map((n) => (
            <div key={n.key} className="flex items-center gap-3 text-xs">
              <span className="w-36 shrink-0 text-[var(--ink-soft)]">{n.label}</span>
              <div className="h-3 flex-1 rounded-full bg-[var(--bg-soft)]">
                <div
                  className="h-3 rounded-full"
                  style={{ width: `${Math.round((100 * n.count) / maxNature)}%`, background: 'var(--gold)', opacity: 0.8 }}
                />
              </div>
              <span className="w-8 shrink-0 text-right font-medium text-[var(--ink)]">{n.count}</span>
            </div>
          ))}
        </div>
        {data.byDay.length > 0 && (
          <p className="mt-3 text-[11px] text-[var(--ink-faint)]">
            {data.byDay.length} day{data.byDay.length === 1 ? '' : 's'} with enquiries, busiest{' '}
            {data.byDay.reduce((a, b) => (b.count > a.count ? b : a)).date} with{' '}
            {data.byDay.reduce((a, b) => (b.count > a.count ? b : a)).count}.
          </p>
        )}
      </section>

      <section className={CARD}>
        <h3 className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">Pipeline by stage</h3>
        <p className="text-xs text-[var(--ink-soft)]">
          Each lead sits at the furthest stage the sheet records for it. "Contact attempted" is every lead the team has touched;
          "Reached the guest" excludes the ones who never picked up.
        </p>
        <div className="mt-4 space-y-2">
          {data.funnel.map((step) => (
            <div key={step.key} className="flex items-center gap-3 text-xs">
              <span className="w-40 shrink-0 text-[var(--ink-soft)]">{step.label}</span>
              <div className="h-4 flex-1 rounded-full bg-[var(--bg-soft)]">
                <div
                  className="h-4 rounded-full"
                  style={{ width: `${Math.round((100 * step.count) / funnelTop)}%`, background: 'var(--ink)', opacity: 0.75 }}
                />
              </div>
              <span className="w-10 shrink-0 text-right font-medium text-[var(--ink)]">{step.count}</span>
              <span className="w-24 shrink-0 text-right text-[10px] text-[var(--ink-faint)]">
                {step.drop === null ? '—' : step.drop > 0 ? `−${step.drop} dropped` : 'no drop'}
              </span>
            </div>
          ))}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 text-[11px] text-[var(--ink-soft)] lg:grid-cols-4">
          {data.stages
            .filter((s) => s.key !== 'not_contacted')
            .map((s) => (
              <div key={s.key} className="rounded-xl bg-[var(--bg-soft)] px-3 py-2">
                <span className="font-semibold text-[var(--ink)]">{s.count}</span> {s.label.toLowerCase()}
              </div>
            ))}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className={CARD}>
          <h3 className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">Conversion</h3>
          <p className="text-xs text-[var(--ink-soft)]">
            A lead counts as converted only when the sheet says so: intent "Converted", or a follow-up note that starts with
            converted, reserved, booked or confirmed.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Tile value={`${data.conversion.converted} of ${data.conversion.total}`} label="Converted / leads in range" note={pct(data.conversion.rate)} />
            <Tile
              value={`${data.conversion.converted} of ${data.conversion.contacted}`}
              label="Converted / leads worked"
              note={pct(data.conversion.contactedRate)}
            />
          </div>
          {data.conversion.total === 0 && (
            <p className="mt-3 text-[11px] text-[var(--ink-faint)]">No enquiries carry a date in this range, so no rate is shown.</p>
          )}
        </section>

        <section className={CARD}>
          <h3 className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">Waiting on a follow-up</h3>
          <p className="text-xs text-[var(--ink-soft)]">Open leads whose next follow-up date has already passed.</p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Tile
              value={String(data.overdue.count)}
              label="Overdue follow-ups"
              note={
                data.overdue.oldestDate
                  ? `Oldest ${data.overdue.oldestDate}${data.overdue.daysOverdue !== null ? ` (${data.overdue.daysOverdue} days)` : ''}`
                  : 'Nothing overdue'
              }
            />
            <Tile
              value={String(data.overdue.openWithoutFollowUpDate + data.overdue.openWithUnreadableFollowUp)}
              label="Open, no usable follow-up date"
              note={`${data.overdue.openWithoutFollowUpDate} blank, ${data.overdue.openWithUnreadableFollowUp} written as a note`}
            />
          </div>
        </section>
      </div>

      <section className={CARD}>
        <details>
          <summary className="cursor-pointer text-xs font-medium text-[var(--ink)]">
            Every value the team typed, and the stage it maps to ({data.rawValues.length})
          </summary>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr>
                  {['Column', 'Value', 'Count', 'Shown as'].map((h) => (
                    <th key={h} className="border-b border-[var(--line)] px-3 py-2 font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.rawValues.map((r) => (
                  <tr key={`${r.field}-${r.value}`}>
                    <td className="px-3 py-1.5 text-[var(--ink-soft)]">{r.field}</td>
                    <td className="px-3 py-1.5">{r.value}</td>
                    <td className="px-3 py-1.5">{r.count}</td>
                    <td className="px-3 py-1.5 text-[var(--ink-soft)]">{r.stage.replace(/_/g, ' ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
        {data.issues.length > 0 && (
          <ul className="mt-4 space-y-1 text-[11px] text-[var(--ink-faint)]">
            {data.issues.map((i) => (
              <li key={i}>· {i}</li>
            ))}
          </ul>
        )}
      </section>
      </>)}
    </div>
  )
}
