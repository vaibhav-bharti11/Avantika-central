import { useCallback, useState } from 'react'
import { GroupStrip } from './components/GroupStrip'
import { Drawer } from './components/Drawer'
import { Constellation } from './views/Constellation'
import type { SphereKey } from './views/Constellation'
import { BizDrawer } from './views/BizDrawer'
import { GodViewDrawer } from './views/GodViewDrawer'
import { CompanyWorkspace } from './views/CompanyWorkspace'
import { GlobalAdminDashboard } from './views/GlobalAdminDashboard'
import { CompanyComparisonView } from './views/CompanyComparisonView'
import { PortfolioHomeView } from './views/PortfolioHomeView'
import { CompanySwitcher } from './components/CompanySwitcher'
import type { ActiveView } from './components/CompanySwitcher'
import type { CompanyId } from './data/types'
import { SheetBanner } from './components/FinancePanel'
import { useBusinessData } from './hooks/useBusinessData'

export default function App() {
  const { biz, groupAlerts, groupContrib } = useBusinessData()
  const [view, setView] = useState<ActiveView>('portfolio')
  const [selectedCompanyId, setSelectedCompanyId] = useState<CompanyId>('basque')
  const [drawerActiveSphere, setDrawerActiveSphere] = useState<SphereKey | null>(null)
  const [drawerOpen, setDrawerOpen] = useState(false)

  const openDrawer = useCallback((key: SphereKey) => {
    setDrawerActiveSphere(key)
    setDrawerOpen(true)
  }, [])

  const closeDrawer = useCallback(() => setDrawerOpen(false), [])

  const handleSelectCompany = (id: CompanyId) => {
    setSelectedCompanyId(id)
    setView('company')
    setDrawerOpen(false)
  }

  const handleOpenWorkspaceFromDrawer = () => {
    if (drawerActiveSphere && drawerActiveSphere !== 'group') {
      setSelectedCompanyId(drawerActiveSphere as CompanyId)
      setView('company')
      setDrawerOpen(false)
    }
  }

  const handleOpenGlobalDashboardFromDrawer = () => {
    setView('god_view')
    setDrawerOpen(false)
  }

  const toggleTheme = () => {
    const h = document.documentElement
    h.dataset.theme = h.dataset.theme === 'light' ? 'dark' : 'light'
  }

  const today = new Date().toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  return (
    <div className="min-h-screen flex flex-col justify-between bg-[var(--bg)]">
      {/* ── Top Header matching reference ── */}
      <header className="flex items-center justify-between px-6 lg:px-10 py-5 border-b border-[var(--line)] bg-[var(--bg)]/90 backdrop-blur-sm sticky top-0 z-40">
        {/* Brand wordmark */}
        <div
          className="flex flex-col cursor-pointer select-none"
          onClick={() => setView('portfolio')}
          title="Return to Portfolio Hub"
        >
          <div className="flex items-center gap-1.5 font-['Cormorant_Garamond'] text-[24px] font-semibold tracking-[0.22em] uppercase text-[var(--ink)]">
            <span className="text-sm text-[#ad8143]">✦</span>
            <span>Avantika</span>
          </div>
          <span className="text-[9px] tracking-[0.28em] uppercase text-[#ad8143] font-semibold pl-4">
            Central Intelligence
          </span>
        </div>

        {/* Center Constellation Hub Pill Dropdown */}
        <div className="flex items-center justify-center">
          <CompanySwitcher
            currentView={view}
            currentCompanyId={selectedCompanyId}
            onSelectCompany={handleSelectCompany}
            onSelectView={setView}
          />
        </div>

        {/* Header Right Actions */}
        <div className="flex items-center gap-4">
          <div className="text-[12.5px] tracking-[0.04em] text-[var(--ink-soft)] font-normal hidden sm:block">
            {today}
          </div>
          <div className="h-4 w-[1px] bg-[var(--line)] hidden sm:block" />

          {/* Theme Toggle Pill */}
          <button
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="relative flex h-7 w-13 items-center rounded-full border border-[var(--line)] bg-[var(--surface)] p-1 shadow-sm transition-all hover:border-[#ad8143]"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#ad8143] text-white shadow-sm transition-transform duration-300">
              <svg className="h-3 w-3" viewBox="0 0 24 24" fill="currentColor">
                <circle cx="12" cy="12" r="5" />
                <path
                  d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </button>

          {/* Avatar: click to sign out */}
          <button
            type="button"
            onClick={() => {
              fetch('/api/session', { method: 'POST', credentials: 'same-origin' }).finally(() => window.location.reload())
            }}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#ded9ce] text-[#4a4238] font-['Cormorant_Garamond'] font-bold text-base shadow-sm border border-[var(--line)] hover:ring-2 hover:ring-[#ad8143]/40 transition-all"
            title="Sign out"
            aria-label="Sign out"
          >
            V
          </button>
        </div>
      </header>

      {/* Main View Router */}
      <main className="flex-1">
        <div className="px-4 sm:px-6"><SheetBanner /></div>
        {/* Exact Reference Image Portfolio View (Default) */}
        {view === 'portfolio' && (
          <div className="animate-in fade-in duration-300">
            <PortfolioHomeView
              group={biz.group}
              onSelectCompany={handleSelectCompany}
              onViewAlerts={() => setView('god_view')}
            />
          </div>
        )}

        {/* Constellation Visual Orbit View */}
        {view === 'constellation' && (
          <div className="animate-in fade-in duration-300">
            <GroupStrip group={biz.group} />
            <Constellation
              biz={biz}
              onOpen={openDrawer}
              onDirectWorkspace={handleSelectCompany}
            />

            <Drawer open={drawerOpen} onClose={closeDrawer}>
              {drawerActiveSphere === 'group' ? (
                <GodViewDrawer
                  group={biz.group}
                  alerts={groupAlerts}
                  contrib={groupContrib}
                  onOpenGlobalDashboard={handleOpenGlobalDashboardFromDrawer}
                />
              ) : drawerActiveSphere ? (
                <BizDrawer
                  biz={biz[drawerActiveSphere]}
                  bizKey={drawerActiveSphere}
                  onOpenWorkspace={handleOpenWorkspaceFromDrawer}
                />
              ) : null}
            </Drawer>
          </div>
        )}

        {/* Individual Company Workspace */}
        {view === 'company' && (
          <CompanyWorkspace
            companyId={selectedCompanyId}
            onBackToConstellation={() => setView('portfolio')}
          />
        )}

        {/* Global Admin God View */}
        {view === 'god_view' && (
          <GlobalAdminDashboard
            onSelectCompany={handleSelectCompany}
            onBackToConstellation={() => setView('portfolio')}
          />
        )}

        {/* Company Comparison View */}
        {view === 'comparison' && (
          <CompanyComparisonView
            onSelectCompany={handleSelectCompany}
            onBackToConstellation={() => setView('portfolio')}
          />
        )}
      </main>

      <footer className="mt-8 py-5 border-t border-[var(--line)] text-center text-[10px] tracking-[0.24em] uppercase text-[var(--ink-faint)]">
        Avantika Central Intelligence · Multi-Outlet Analytics &amp; Social Engine
      </footer>
    </div>
  )
}
