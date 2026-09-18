import { useCallback, useState } from 'react'
import { GroupStrip } from './components/GroupStrip'
import { Drawer } from './components/Drawer'
import { Constellation } from './views/Constellation'
import type { SphereKey } from './views/Constellation'
import { BizDrawer } from './views/BizDrawer'
import { GodViewDrawer } from './views/GodViewDrawer'
import { useBusinessData } from './hooks/useBusinessData'

export default function App() {
  const { biz, groupAlerts, groupContrib } = useBusinessData()
  // `active` keeps the last-opened sphere so drawer content stays put
  // during the slide-out transition (matches prototype behaviour).
  const [active, setActive] = useState<SphereKey | null>(null)
  const [open, setOpen] = useState(false)

  const openDrawer = useCallback((key: SphereKey) => {
    setActive(key)
    setOpen(true)
  }, [])
  const closeDrawer = useCallback(() => setOpen(false), [])

  const toggleTheme = () => {
    const h = document.documentElement
    h.dataset.theme = h.dataset.theme === 'light' ? 'dark' : 'light'
  }

  const today = new Date().toLocaleDateString('en-IN', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  })

  return (
    <>
      <header>
        <div className="wordmark">
          <h1>Avantika</h1>
          <span>Central Intelligence</span>
        </div>
        <div className="hdr-right">
          <div className="hdr-date">{today}</div>
          <button className="theme-toggle" aria-label="Toggle dark mode" onClick={toggleTheme} />
        </div>
      </header>

      <GroupStrip group={biz.group} />

      <Constellation biz={biz} onOpen={openDrawer} />

      <Drawer open={open} onClose={closeDrawer}>
        {active === 'group' ? (
          <GodViewDrawer group={biz.group} alerts={groupAlerts} contrib={groupContrib} />
        ) : active ? (
          <BizDrawer biz={biz[active]} />
        ) : null}
      </Drawer>

      <footer>Architected by Jenesis</footer>
    </>
  )
}
