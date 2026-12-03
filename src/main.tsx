import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { SheetProvider } from './context/SheetContext'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SheetProvider>
      <App />
    </SheetProvider>
  </StrictMode>,
)
