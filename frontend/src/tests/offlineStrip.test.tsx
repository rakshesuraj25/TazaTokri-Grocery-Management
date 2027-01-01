import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { http, HttpResponse } from 'msw'
import { queryClient } from '@/app/providers'
import { OfflineStrip } from '@/components/layout/OfflineStrip'
import en from '@/i18n/locales/en.json'
import { api, toApiError } from '@/lib/api'
import { server } from '@/mocks/server'

const internet = (on: boolean) => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(on)
  window.dispatchEvent(new Event(on ? 'online' : 'offline'))
}
const show = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <OfflineStrip />
    </MemoryRouter>,
  )

afterEach(() => vi.restoreAllMocks())

describe('without internet', () => {
  it('says so at the top of the page, and goes away when the internet is back', () => {
    show('/shop')
    expect(screen.queryByTestId('offline-strip')).not.toBeInTheDocument()
    act(() => internet(false))
    expect(screen.getByTestId('offline-strip')).toHaveTextContent(en.common.offlineStrip)
    act(() => internet(true))
    expect(screen.queryByTestId('offline-strip')).not.toBeInTheDocument()
  })

  it('leaves the counter and the rider alone: their pages say it themselves', () => {
    internet(false)
    for (const path of ['/staff/sale', '/delivery']) {
      const { unmount } = show(path)
      expect(screen.queryByTestId('offline-strip')).not.toBeInTheDocument()
      unmount()
    }
  })

  it('tries to save at once instead of waiting silently for the internet', () => {
    expect(queryClient.getDefaultOptions().mutations?.networkMode).toBe('always')
  })

  it('calls an answer that breaks off in the middle "no internet"', async () => {
    server.use(
      http.get('*/api/test/breaks', () => {
        const body = new ReadableStream({
          start(c) {
            c.enqueue(new TextEncoder().encode('{"a":'))
            c.error(new Error('line lost'))
          },
        })
        return new HttpResponse(body, { headers: { 'Content-Type': 'application/json' } })
      }),
    )
    const error = await api.get('/api/test/breaks', { public: true }).then(() => null, toApiError)
    expect(error).toMatchObject({ status: 0, message: en.errors.network })
  })
})
