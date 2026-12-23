import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { AccountId } from '../data/types'
import { applyOverrides } from '../data/overrides'
import { useOverrides } from '../hooks/useOverrides'
import { SHEET_POLL_MS, fetchTab, parseCovers, parseFinance, parseMarketing, parsePosts, withCovers } from '../data/sheet'
import type { FinanceDay, MarketingRow, PublicPost, SheetRow } from '../data/sheet'

interface SheetState {
  days: FinanceDay[]
  outlets: SheetRow[]
  refreshStatus: SheetRow[]
  channels: SheetRow[]
  posts: PublicPost[]
  tenders: SheetRow[]
  sys: Record<string, SheetRow[]>
  fetchedAt: string | null
  loading: boolean
  error: string | null
  refreshing: boolean
  marketingData: Partial<Record<AccountId, MarketingRow>>
  marketingError: Error | null
  marketingLoading: boolean
}

const initial: SheetState = {
  days: [],
  outlets: [],
  refreshStatus: [],
  channels: [],
  posts: [],
  tenders: [],
  sys: {},
  fetchedAt: null,
  loading: true,
  error: null,
  refreshing: false,
  marketingData: {},
  marketingError: null,
  marketingLoading: true,
}

const Ctx = createContext<SheetState & { refresh: () => void }>({ ...initial, refresh: () => {} })

export function SheetProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SheetState>(initial)
  const busy = useRef(false)
  const alive = useRef(false)

  const load = useCallback(async () => {
    if (busy.current) return
    busy.current = true
    setState((s) => ({ ...s, refreshing: true }))
    try {
      const SYS_TABS = ['SysWalkinDaily', 'SysFeedbackDaily', 'SysAttendanceDaily', 'SysServiceDaily', 'SysSnapshot']
      const sysP = Promise.all(
        SYS_TABS.map((t) =>
          fetchTab(t).then(
            (rows) => [t, rows] as const,
            () => [t, null] as const,
          ),
        ),
      )
      const [fin, mkt, chn, tnd, pst, sysR] = await Promise.allSettled([
        Promise.all([
          fetchTab('FinanceDaily'),
          fetchTab('Outlets'),
          fetchTab('RefreshStatus'),
          // The cover count APC divides by. A missing or unreadable tab leaves every day's covers null,
          // which reads as No data on the card, never as zero covers.
          fetchTab('DailyRevenue').catch(() => [] as SheetRow[]),
        ]).then(
          ([finance, outlets, refreshStatus, revenue]) => {
            if (!finance.length || !outlets.length)
              throw new Error('Sheet returned no finance data; keeping the previous snapshot')
            return { days: withCovers(parseFinance(finance), parseCovers(revenue)), outlets, refreshStatus, fetchedAt: new Date().toISOString() }
          },
        ),
        fetchTab('MarketingSnapshot').then(parseMarketing),
        fetchTab('ChannelDaily'),
        fetchTab('TenderDaily'),
        fetchTab('IGPosts').then(parsePosts),
        sysP,
      ])
      if (!alive.current) return
      setState((s) => ({
        ...s,
        ...(fin.status === 'fulfilled'
          ? { ...fin.value, error: null }
          : { error: String(fin.reason instanceof Error ? fin.reason.message : fin.reason) }),
        ...(mkt.status === 'fulfilled'
          ? { marketingData: mkt.value, marketingError: null }
          : { marketingError: mkt.reason instanceof Error ? mkt.reason : new Error('Marketing snapshot unavailable') }),
        ...(chn.status === 'fulfilled' ? { channels: chn.value } : {}),
        ...(tnd.status === 'fulfilled' ? { tenders: tnd.value } : {}),
        ...(pst.status === 'fulfilled' ? { posts: pst.value } : {}),
        ...(sysR.status === 'fulfilled'
          ? { sys: Object.fromEntries(sysR.value.filter(([, r]) => r !== null).map(([t, r]) => [t, r as SheetRow[]])) }
          : {}),
        loading: false,
        refreshing: false,
        marketingLoading: false,
      }))
    } catch (e) {
      if (alive.current)
        setState((s) => ({
          ...s,
          loading: false,
          refreshing: false,
          marketingLoading: false,
          error: e instanceof Error ? e.message : 'Finance sheet could not be loaded',
        }))
    } finally {
      busy.current = false
    }
  }, [])

  useEffect(() => {
    alive.current = true
    void load()
    const tick = () => {
      if (!document.hidden) void load()
    }
    const timer = window.setInterval(tick, SHEET_POLL_MS)
    window.addEventListener('focus', tick)
    window.addEventListener('online', tick)
    document.addEventListener('visibilitychange', tick)
    return () => {
      alive.current = false
      window.clearInterval(timer)
      window.removeEventListener('focus', tick)
      window.removeEventListener('online', tick)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [load])

  // Hand edits are laid over what was read, never written into it, so a refresh keeps them and a revert
  // needs no reload.
  const overrides = useOverrides()
  const shown = useMemo(
    () => applyOverrides(state.days, state.channels, state.tenders, overrides),
    [state.days, state.channels, state.tenders, overrides],
  )

  return <Ctx.Provider value={{ ...state, ...shown, refresh: () => void load() }}>{children}</Ctx.Provider>
}

export const useSheet = () => useContext(Ctx)
