import { useEffect, useState } from 'react'

import {
  fetchMarketingData,
  type MarketingDataByCompany,
} from '../services/marketingData'

interface MarketingDataState {
  data: MarketingDataByCompany
  loading: boolean
  error: Error | null
}

export function useMarketingData(): MarketingDataState {
  const endpoint = import.meta.env.VITE_MARKETING_DATA_URL
  const [state, setState] = useState<MarketingDataState>({
    data: {},
    loading: Boolean(endpoint),
    error: endpoint ? null : new Error('Live marketing data is not configured'),
  })

  useEffect(() => {
    if (!endpoint) return

    let active = true
    fetchMarketingData(endpoint)
      .then((data) => {
        if (active) setState({ data, loading: false, error: null })
      })
      .catch((error: unknown) => {
        if (!active) return
        setState({
          data: {},
          loading: false,
          error: error instanceof Error ? error : new Error('Live marketing data failed'),
        })
      })

    return () => {
      active = false
    }
  }, [endpoint])

  return state
}
