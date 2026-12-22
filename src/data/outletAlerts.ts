import type { CompanyId } from './types'
import { outletFor } from './sheet'
import type { FinanceDay, SheetRow } from './sheet'
import { buildAlerts, marginAfterPurchases, parseThresholds, payables, ratingViews } from './founder'
import type { FounderTabs } from './founder'
import { businessDate, costPerLead, emptyNights, missedReports, outletKey, serviceDays } from './feeds'
import type { Row } from './feeds'

/** The one place that assembles alert inputs, so Founder Desk and Operations always agree. */
export function outletAlerts(
  companyId: CompanyId,
  src: { founder: FounderTabs; days: FinanceDay[]; sys: Record<string, SheetRow[]>; spend: Row[]; leads: Row[]; events: Row[]; today: string; service: Row[] },
) {
  const { founder: f, days, sys, today } = src
  const outlet = outletFor(companyId)
  const mine = (rows: SheetRow[] = []) => rows.filter((r) => outletKey(r.outlet) === companyId)
  const biz = businessDate()
  // Service reports have one source now: the service app's own rows, the same ones the card counts.
  const svcDays = serviceDays(src.service)
  return buildAlerts({
    outletId: outlet,
    days,
    today,
    thresholds: parseThresholds(f.thresholds),
    ratings: ratingViews(f.ratings, companyId),
    attendance: mine(sys.SysAttendanceDaily),
    service: mine(svcDays),
    margin: outlet ? marginAfterPurchases(f.purchases, days, outlet) : null,
    pay: outlet ? payables(f.purchases, f.suppliers, outlet) : null,
    costPerLead: costPerLead(src.spend, src.leads, biz.slice(0, 7), companyId),
    missedReports: missedReports(svcDays, companyId, biz),
    emptyNights: emptyNights(src.events, companyId, biz),
  })
}
