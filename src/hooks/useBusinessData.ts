import { BIZ, GROUP_ALERTS, GROUP_CONTRIB } from '../data/seed'
import type { BizData, BizAlert, MixRow } from '../data/seed'

export interface BusinessData {
  biz: BizData
  groupAlerts: BizAlert[]
  groupContrib: MixRow[]
}

/**
 * Single source of truth for dashboard data.
 * Currently returns the seed synchronously; when the API lands, swap the
 * body for a fetch + cache (the return shape stays identical, so no
 * component changes).
 */
export function useBusinessData(): BusinessData {
  return { biz: BIZ, groupAlerts: GROUP_ALERTS, groupContrib: GROUP_CONTRIB }
}
