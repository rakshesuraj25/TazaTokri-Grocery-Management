import React from 'react'
import ReactDOM from 'react-dom/client'
import { App } from './app/App'
import { watchOtherTabs } from './features/auth/otherTab'
import { handleUnauthorized } from './features/auth/sessionExpiry'
import { queryClient } from './app/providers'
import { i18nReady } from './i18n/index'
import './styles/globals.css'
import { initFrontendMonitoring } from './lib/sentry'
import { initTextSize } from './lib/textSize'
import { initTheme } from './lib/theme'

// Apply light/dark before the first render (follows the device unless the user chose).
initTheme()
initTextSize()
initFrontendMonitoring()

/** Global 401 handler: the API client dispatches `auth:unauthorized`. */
window.addEventListener('auth:unauthorized', () => {
  handleUnauthorized(queryClient, window.location.pathname, (url) => window.location.assign(url))
})

watchOtherTabs(() => window.location.reload())

async function prepare() {
  // MSW mocks ONLY when VITE_USE_MOCKS=true (default false).
  if (import.meta.env.VITE_USE_MOCKS === 'true') {
    const { worker } = await import('./mocks/browser')
    await worker.start({ onUnhandledRequest: 'bypass' })
  }
}

void Promise.all([i18nReady, prepare()]).then(() => {
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  )
})
