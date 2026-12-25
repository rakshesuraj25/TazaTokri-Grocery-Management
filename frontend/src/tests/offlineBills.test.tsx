import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { useAuthStore } from '@/features/auth/store'
import type { StaffCatalogItem } from '@/features/catalog/types'
import { OfflineBills } from '@/features/sales/components/OfflineBills'
import {
  getOfflineBills,
  keepOfflineBill,
  loadCounterList,
  makeOfflineBill,
  saveCounterList,
  sendOfflineBills,
  withoutWaiting,
} from '@/features/sales/offlineBills'
import { useQuickSaleController } from '@/features/sales/useQuickSaleController'
import { useAutoSendOfflineBills } from '@/features/sales/useSendOfflineBills'
import { server } from '@/mocks/server'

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

let online = true
const setOnline = (value: boolean) => {
  online = value
  onlineManager.setOnline(value) // the query library only listens while a page is open
  window.dispatchEvent(new Event(value ? 'online' : 'offline'))
}

const login = (roles: Array<'STAFF' | 'OWNER'> = ['STAFF'], userId = 7) =>
  useAuthStore.getState().setUser({ userId, fullName: 'Asha', roles, expiresInMinutes: 720 }, 't')

const waiting = (clientRef: string, quantity = '1.5', userId = 7) =>
  keepOfflineBill(
    makeOfflineBill({
      clientRef,
      paymentMethod: 'CASH',
      lines: [{ item: onion, quantity }],
      userId,
      soldBy: 'Asha',
      now: new Date('2026-12-25T10:00:00Z'),
    }),
  )

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {children}
  </QueryClientProvider>
)

const saved = { id: 90, createdAt: '2026-12-25T15:30:00', paymentMethod: 'CASH', items: [] }

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  vi.spyOn(navigator, 'onLine', 'get').mockImplementation(() => online)
  setOnline(true)
  login()
  server.use(http.get('*/api/staff/catalog', () => HttpResponse.json([onion])))
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('counter bills without internet', () => {
  async function openCounterWithOnion() {
    const counter = renderHook(() => useQuickSaleController(), { wrapper })
    await waitFor(() => expect(counter.result.current.items).toHaveLength(1))
    act(() => counter.result.current.handleAddQty(onion, '1.500'))
    return counter
  }

  it('keeps the bill on the phone, gives a receipt and starts a new bill', async () => {
    const counter = await openCounterWithOnion()
    act(() => setOnline(false))
    act(() => counter.result.current.handleSubmit())

    expect(getOfflineBills()).toMatchObject([
      {
        total: '60.00',
        userId: 7,
        items: [{ vegetableId: 1, quantity: '1.5', unitPrice: '40.00' }],
      },
    ])
    expect(counter.result.current.completedSale).toMatchObject({
      offline: true,
      totalAmount: '60.00',
    })
    expect(counter.result.current.syncedLines).toHaveLength(0)
    // The next bill cannot sell the same onions again.
    expect(Number(counter.result.current.items?.[0]?.stock)).toBe(8.5)
  })

  it('does the same when the server gives no answer, with the same bill key', async () => {
    let triedRef = ''
    server.use(
      http.post('*/api/sales', async ({ request }) => {
        triedRef = ((await request.json()) as { clientRef: string }).clientRef
        return HttpResponse.error()
      }),
    )
    const counter = await openCounterWithOnion()
    act(() => counter.result.current.handleSubmit())
    await waitFor(() => expect(getOfflineBills()).toHaveLength(1))
    expect(getOfflineBills()[0]?.clientRef).toBe(triedRef)
  })

  it('still shows a real refusal and keeps the bill open', async () => {
    server.use(
      http.post('*/api/sales', () => HttpResponse.json({ message: 'Only 1 KG' }, { status: 409 })),
    )
    const counter = await openCounterWithOnion()
    act(() => counter.result.current.handleSubmit())
    await waitFor(() => expect(counter.result.current.submitError).toBe('Only 1 KG'))
    expect(getOfflineBills()).toHaveLength(0)
    expect(counter.result.current.syncedLines).toHaveLength(1)
  })

  it('leaves the bill open when the phone cannot keep it', async () => {
    const counter = await openCounterWithOnion()
    act(() => setOnline(false))
    const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    act(() => counter.result.current.handleSubmit())
    full.mockRestore()
    expect(counter.result.current.submitError).toMatch(/paper/i)
    expect(counter.result.current.syncedLines).toHaveLength(1)
  })

  it('opens the counter from the kept list, but not from an old one', async () => {
    saveCounterList([onion])
    setOnline(false)
    const counter = renderHook(() => useQuickSaleController(), { wrapper })
    expect(counter.result.current.items?.[0]?.nameEn).toBe('Onion')
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 25 * 60 * 60 * 1000)
    expect(loadCounterList()).toBeNull()
  })
})

describe('sending the waiting bills', () => {
  it('sends each one, keeps the refused one and stops without internet', async () => {
    waiting('a')
    waiting('b')
    waiting('c')
    const seen: string[] = []
    server.use(
      http.post('*/api/sales/offline', async ({ request }) => {
        const body = (await request.json()) as { clientRef: string; soldAt: string; today: boolean }
        seen.push(body.clientRef)
        expect(body).toMatchObject({ soldAt: '2026-12-25T10:00:00.000Z', today: false })
        if (body.clientRef === 'a') return HttpResponse.json(saved, { status: 201 })
        if (body.clientRef === 'b') {
          return HttpResponse.json({ message: 'x', code: 'OFFLINE_STOCK_SHORT' }, { status: 400 })
        }
        return HttpResponse.error()
      }),
    )
    const result = await sendOfflineBills(['a', 'b', 'c'])
    expect(result).toEqual({ saved: 1, refused: 1, stopped: true })
    expect(seen).toEqual(['a', 'b', 'c'])
    expect(getOfflineBills().map((b) => [b.clientRef, b.problem?.code])).toEqual([
      ['b', 'OFFLINE_STOCK_SHORT'],
      ['c', undefined],
    ])
  })

  it('goes by itself when the internet is back, but only for the person who is signed in', async () => {
    waiting('mine')
    waiting('other', '1', 8)
    setOnline(false)
    const sent: string[] = []
    server.use(
      http.post('*/api/sales/offline', async ({ request }) => {
        sent.push(((await request.json()) as { clientRef: string }).clientRef)
        return HttpResponse.json(saved, { status: 201 })
      }),
    )
    renderHook(() => useAutoSendOfflineBills(), { wrapper })
    act(() => setOnline(true))
    await waitFor(() => expect(sent).toEqual(['mine']), { timeout: 5_000 })
    await waitFor(() => expect(getOfflineBills().map((b) => b.clientRef)).toEqual(['other']))
  })

  it('takes waiting bills off the stock', () => {
    waiting('a', '9')
    waiting('b', '4')
    expect(withoutWaiting([onion], getOfflineBills())[0]?.stock).toBe('0')
  })
})

describe('the list of waiting bills', () => {
  const show = () => {
    render(<OfflineBills catalog={[{ ...onion, stock: '1' }]} />, { wrapper })
    fireEvent.click(screen.getByRole('button', { name: 'See bills' }))
    return within(screen.getByRole('dialog'))
  }

  const refuse = async (code: string) => {
    server.use(
      http.post('*/api/sales/offline', () =>
        HttpResponse.json({ message: 'no', code }, { status: 400 }),
      ),
    )
    await sendOfflineBills(['a'])
  }

  it('is not there when everything is fine', () => {
    const { container } = render(<OfflineBills catalog={[]} />, { wrapper })
    expect(container).toBeEmptyDOMElement()
  })

  it('names the vegetable that is short; staff cannot remove a bill', async () => {
    waiting('a')
    await refuse('OFFLINE_STOCK_SHORT')
    const dialog = show()
    expect(dialog.getByText('Onion: sold 1.5 kg, app has 1 kg')).toBeInTheDocument()
    expect(dialog.getByRole('button', { name: 'Try again' })).toBeEnabled()
    expect(dialog.queryByRole('button', { name: 'Remove' })).not.toBeInTheDocument()
  })

  it('lets the owner count a bill of a closed day today, or remove it after a second question', async () => {
    login(['OWNER'])
    waiting('a')
    await refuse('OFFLINE_DAY_CLOSED')
    const dialog = show()
    let today: unknown
    server.use(
      http.post('*/api/sales/offline', async ({ request }) => {
        today = ((await request.json()) as { today: boolean }).today
        return HttpResponse.error()
      }),
    )
    fireEvent.click(dialog.getByRole('button', { name: 'Count it today' }))
    await waitFor(() => expect(today).toBe(true))

    fireEvent.click(dialog.getByRole('button', { name: 'Remove' }))
    expect(getOfflineBills()).toHaveLength(1)
    fireEvent.click(dialog.getByRole('button', { name: 'Yes, remove it' }))
    expect(getOfflineBills()).toHaveLength(0)
  })
})
