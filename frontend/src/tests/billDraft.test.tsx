import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { handleUnauthorized } from '@/features/auth/sessionExpiry'
import { useAuthStore } from '@/features/auth/store'
import type { StaffCatalogItem } from '@/features/catalog/types'
import { getOfflineBills } from '@/features/sales/offlineBills'
import { useQuickSaleController } from '@/features/sales/useQuickSaleController'
import { server } from '@/mocks/server'

const KEY = 'tazatokri-bill-draft'
const onion: StaffCatalogItem = {
  id: 1,
  nameEn: 'Onion',
  category: 'Everyday Vegetables',
  baseUnit: 'KG',
  pricePerUnit: '40.00',
  stock: '10.000',
  available: true,
  options: [],
}

const login = (userId: number) =>
  useAuthStore.getState().setUser({ userId, roles: ['STAFF'], expiresInMinutes: 720 }, 'test-token')

function openScreen() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  return { client, ...renderHook(() => useQuickSaleController(), { wrapper }) }
}

describe('unfinished Quick Sale bill', () => {
  let sentRefs: string[]

  beforeEach(() => {
    sessionStorage.clear()
    localStorage.removeItem('tazatokri-offline-bills')
    sentRefs = []
    login(7)
    server.use(http.get('*/api/staff/catalog', () => HttpResponse.json([onion])))
  })

  const addOnion = (screen: ReturnType<typeof openScreen>) =>
    act(() => screen.result.current.handleAddQty(onion, '1.500'))

  it('comes back after a refresh with its payment method and the latest price', async () => {
    const first = openScreen()
    addOnion(first)
    act(() => first.result.current.setPaymentMethod('UPI'))
    first.unmount()

    server.use(
      http.get('*/api/staff/catalog', () => HttpResponse.json([{ ...onion, pricePerUnit: '50.00' }])),
    )
    const second = openScreen()
    expect(second.result.current.syncedLines[0]?.quantity).toBe('1.5')
    expect(second.result.current.paymentMethod).toBe('UPI')
    await waitFor(() => expect(Number(second.result.current.estimatedTotal)).toBe(75))
  })

  it('survives an expired login when the same person logs in again', () => {
    const first = openScreen()
    addOnion(first)
    act(() => handleUnauthorized(first.client, '/staff/sale', () => {}))
    first.unmount()

    login(7)
    expect(openScreen().result.current.syncedLines).toHaveLength(1)
  })

  it('is not shown to a different person on the same device', () => {
    const first = openScreen()
    addOnion(first)
    first.unmount()

    login(8)
    expect(openScreen().result.current.syncedLines).toHaveLength(0)
  })

  it('keeps the bill with the same key after a lost reply, so a retry cannot bill twice', async () => {
    server.use(
      http.post('*/api/sales', async ({ request }) => {
        sentRefs.push(((await request.json()) as { clientRef: string }).clientRef)
        return HttpResponse.error()
      }),
    )
    const first = openScreen()
    addOnion(first)
    act(() => first.result.current.handleSubmit())
    await waitFor(() => expect(first.result.current.syncedLines).toHaveLength(0))
    // It waits on this phone (offlineBills.test.tsx) and goes to the server with the same key.
    expect(getOfflineBills().map((b) => b.clientRef)).toEqual(sentRefs)
    expect(sessionStorage.getItem(KEY)).toBeNull()
  })

  it('ignores a bill older than 12 hours and damaged data', () => {
    const first = openScreen()
    addOnion(first)
    first.unmount()
    const stored = JSON.parse(sessionStorage.getItem(KEY)!)
    sessionStorage.setItem(KEY, JSON.stringify({ ...stored, savedAt: Date.now() - 13 * 3_600_000 }))
    const old = openScreen()
    expect(old.result.current.syncedLines).toHaveLength(0)
    old.unmount()

    sessionStorage.setItem(KEY, '{broken')
    expect(openScreen().result.current.syncedLines).toHaveLength(0)
  })
})
