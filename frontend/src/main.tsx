import React from 'react'
import ReactDOM from 'react-dom/client'
import { z } from 'zod'
import { App } from './app/App'
import { handleUnauthorized } from './features/auth/sessionExpiry'
import { queryClient } from './app/providers'
import './i18n/index'
import './styles/globals.css'
import { initTheme } from './lib/theme'

// The Content-Security-Policy forbids eval; tell Zod not to probe for it on every page.
z.config({ jitless: true })

// Apply light/dark before the first render (follows the device unless the user chose).
initTheme()

/** Global 401 handler: the API client dispatches `auth:unauthorized`. */
window.addEventListener('auth:unauthorized', () => {
  handleUnauthorized(queryClient, window.location.pathname, (url) => window.location.assign(url))
})

async function prepare() {
  // MSW mocks ONLY when VITE_USE_MOCKS=true (default false).
  if (import.meta.env.VITE_USE_MOCKS === 'true') {
    const { worker } = await import('./mocks/browser')
    await worker.start({ onUnhandledRequest: 'bypass' })
  }
}

void prepare().then(() => {
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  )
})
