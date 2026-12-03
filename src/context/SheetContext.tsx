import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { CompanyId } from '../data/types'
import { SHEET_POLL_MS, fetchTab, parseFinance, parseMarketing, parsePosts, parseProfileDaily } from '../data/sheet'
import type { FinanceDay, MarketingRow, ProfilePoint, PublicPost, SheetRow } from '../data/sheet'

interface SheetState {
  days: FinanceDay[]
  outlets: SheetRow[]
  refreshStatus: SheetRow[]
  channels: SheetRow[]
  profileDaily: Partial<Record<CompanyId, ProfilePoint[]>>
  posts: PublicPost[]
  tenders: SheetRow[]
  sys: Record<string, SheetRow[]>
  fetchedAt: string | null
  loading: boolean
  error: string | null
  refreshing: boolean
  marketingData: Partial<Record<CompanyId, MarketingRow>>
  marketingError: Error | null
  marketingLoading: boolean
}

const initial: SheetState = {
  days: [],
  outlets: [],
  refreshStatus: [],
  channels: [],
  profileDaily: {},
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
      const [fin, mkt, chn, tnd, prof, pst, sysR] = await Promise.allSettled([
        Promise.all([fetchTab('FinanceDaily'), fetchTab('Outlets'), fetchTab('RefreshStatus')]).then(
          ([finance, outlets, refreshStatus]) => {
            if (!finance.length || !outlets.length)
              throw new Error('Sheet returned no finance data; keeping the previous snapshot')
            return { days: parseFinance(finance), outlets, refreshStatus, fetchedAt: new Date().toISOString() }
          },
        ),
        fetchTab('MarketingSnapshot').then(parseMarketing),
        fetchTab('ChannelDaily'),
        fetchTab('TenderDaily'),
        fetchTab('IGProfileDaily').then(parseProfileDaily),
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
        ...(prof.status === 'fulfilled' ? { profileDaily: prof.value } : {}),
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

  return <Ctx.Provider value={{ ...state, refresh: () => void load() }}>{children}</Ctx.Provider>
}

export const useSheet = () => useContext(Ctx)
