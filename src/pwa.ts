import { registerSW } from 'virtual:pwa-register'

/**
 * A dashboard left open in a tab must not keep showing yesterday's numbers. When a new build is
 * ready the worker says so once, in a plain bar with a Reload button, and does nothing until it is
 * pressed: no silent reload in the middle of reading, and no stale figure that looks current.
 */
export function registerServiceWorker() {
  const update = registerSW({
    onNeedRefresh() {
      if (document.getElementById('ac-update')) return
      const bar = document.createElement('div')
      bar.id = 'ac-update'
      bar.setAttribute('role', 'status')
      bar.style.cssText =
        'position:fixed;left:50%;transform:translateX(-50%);bottom:16px;z-index:9999;display:flex;gap:12px;align-items:center;' +
        'padding:10px 14px;border-radius:14px;border:1px solid rgba(28,26,23,.16);background:#FAF7F2;color:#1c1a17;' +
        'font:13px/1.35 system-ui,-apple-system,Segoe UI,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.14);max-width:calc(100vw - 24px)'
      const text = document.createElement('span')
      text.textContent = 'A newer version of this dashboard is ready.'
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = 'Reload'
      button.style.cssText =
        'min-height:32px;padding:0 14px;border-radius:10px;border:1px solid rgba(28,26,23,.2);background:#fff;color:inherit;' +
        'font:inherit;cursor:pointer;white-space:nowrap'
      button.addEventListener('click', () => { update(true) })
      bar.appendChild(text)
      bar.appendChild(button)
      document.body.appendChild(bar)
    },
  })
}
