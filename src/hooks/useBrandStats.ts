import { useMemo } from 'react'
import { COMPANIES } from '../data/brands'
import type { CompanyId } from '../data/types'
import { outletFor, summarize } from '../data/sheet'
import type { FinanceSummary } from '../data/sheet'
import { useSheet } from '../context/SheetContext'

export const BRAND_IDS: CompanyId[] = ['basque', 'kampai', 'embassyR', 'embassyC']

export interface BrandStats {
  id: CompanyId
  name: string
  type: string
  city: string
  hasFinance: boolean
  today: FinanceSummary | null
  month: FinanceSummary | null
  followers?: number
  posts?: number
  rating?: number
  reviews?: number
}

/** Real numbers only: finance from the sheet, marketing from the sheet. Nothing is estimated. */
export function useBrandStats(): BrandStats[] {
  const { days, marketingData } = useSheet()
  return useMemo(
    () =>
      BRAND_IDS.map((id) => {
        const outlet = outletFor(id)
        const mk = marketingData[id]
        return {
          id,
          name: COMPANIES[id].name,
          type: COMPANIES[id].type,
          city: COMPANIES[id].city,
          hasFinance: !!outlet,
          today: outlet ? summarize(days, outlet, 'today') : null,
          month: outlet ? summarize(days, outlet, 'this_month') : null,
          followers: mk?.instagramFollowers,
          posts: mk?.instagramPosts,
          rating: mk?.googleRating,
          reviews: mk?.googleReviewCount,
        }
      }),
    [days, marketingData],
  )
}
