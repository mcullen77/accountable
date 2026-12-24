import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'

import '@fontsource-variable/instrument-sans/wght.css'
import '@fontsource/instrument-serif/400.css'
import '@fontsource-variable/jetbrains-mono/wght.css'

// Before the app, so that each component's own styles win over these
import './styles/tokens.css'
import './styles/base.css'
import { QueryProvider } from './api/QueryProvider'
import { Notifications } from './lib/notify'
import { App } from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryProvider>
      <BrowserRouter>
        <App />
      </BrowserRouter>
      <Notifications />
    </QueryProvider>
  </StrictMode>,
)
