import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterAll, afterEach, beforeAll } from 'vitest'
import { server } from '@/mocks/server'
import i18n from '@/i18n'
import hi from '@/i18n/locales/hi.json'
import mr from '@/i18n/locales/mr.json'

// In the app these two are fetched when needed; here they are ready, so a test can switch at once.
i18n.addResourceBundle('mr', 'translation', mr)
i18n.addResourceBundle('hi', 'translation', hi)

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => {
  cleanup()
  server.resetHandlers()
  localStorage.clear()
})
afterAll(() => server.close())
