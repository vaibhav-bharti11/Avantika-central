import type { CompanyId } from '../../data/types'
import { businessDate, isEmbassyRestaurant, outletKey } from '../../data/feeds'
import type { OutletFilter } from '../../data/feeds'
import { useFeeds } from '../../hooks/useFeeds'
import type { Feeds } from '../../hooks/useFeeds'
import { MarketingTab } from './MarketingTab'
import { EventsTab } from './EventsTab'
import { OperationsTab } from './OperationsTab'
import { HrTab } from './HrTab'
import { SystemsPanel } from '../SystemsPanel'

export const GROUP_TABS = [
  { key: 'marketing', label: 'Marketing' },
  // Section 18: events is its own section and holds only the calendar. The customer figures it used
  // to carry are Know Your Customer now (section 19).
  { key: 'events', label: 'Events' },
  // Section 11: Operations and Systems are one tab. Section 20: HR and Attendance are one tab.
  { key: 'operations', label: 'Operations' },
  { key: 'hr', label: 'HR' },
] as const
export type GroupTabKey = (typeof GROUP_TABS)[number]['key']

/** The dates chosen at the top of the page, with the words that stand for them. */
export interface TabRange { start: string; end: string; when: string }
export interface TabProps { feeds: Feeds; outlet: OutletFilter; today: string; range: TabRange }

export function GroupTab({ companyId, tab, range, onOpenFounderDesk }: { companyId: CompanyId; tab: GroupTabKey; range: TabRange; onOpenFounderDesk: (id: CompanyId) => void }) {
  const feeds = useFeeds()
  // Inside a brand, only that brand's rows. The company-wide view is the centre card.
  const outlet: OutletFilter = companyId
  const props: TabProps = { feeds, outlet, today: businessDate(), range }
  const unknown = Object.values(feeds).reduce((n, f) => n + f.rows.filter((r) => 'outlet_id' in r && !outletKey(r.outlet_id)).length, 0)
  const shared = isEmbassyRestaurant(companyId) ? Object.values(feeds).reduce((n, f) => n + f.rows.filter((r) => outletKey(r.outlet_id) === 'embassy').length, 0) : 0
  return (
    <div className="space-y-6">
      {shared > 0 && <p className="text-xs text-[var(--crimson)]">{shared} sheet rows say only “Embassy”. They count in company totals but in neither restaurant.</p>}
      {tab === 'marketing' && <MarketingTab {...props} />}
      {tab === 'events' && <EventsTab {...props} />}
      {tab === 'operations' && (
        <>
          <OperationsTab {...props} onOpenFounderDesk={onOpenFounderDesk} />
          {/* The green and red indicators that used to be their own tab, at the foot of Operations. */}
          <SystemsPanel companyId={companyId} />
        </>
      )}
      {tab === 'hr' && <HrTab {...props} />}
      {/* A data-quality footnote, at the foot of the tab: a red line across the top of every screen is
          something the reader has to get past before any figure. */}
      {unknown > 0 && <p className="text-[10px] text-[var(--ink-faint)]">{unknown} sheet rows have an outlet_id this dashboard does not map, so they count only in the company-wide view.</p>}
    </div>
  )
}
