import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { SheetProvider } from './context/SheetContext'
import { AuthGate } from './components/AuthGate'
import { registerServiceWorker } from './pwa'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthGate>
      <SheetProvider>
        <App />
      </SheetProvider>
    </AuthGate>
  </StrictMode>,
)

// A new build arrives as a plain offer to reload, so an open tab cannot keep showing old numbers.
registerServiceWorker()
