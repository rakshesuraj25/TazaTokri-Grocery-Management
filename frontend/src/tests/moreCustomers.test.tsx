import { readFileSync } from 'node:fs'
import type { ReactElement } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { server } from '@/mocks/server'
import { useAuthStore } from '@/features/auth/store'
import { useCartStore } from '@/features/cart/store'
import { catalogApi } from '@/features/catalog/api'
import { VegetableCard } from '@/features/catalog/components/VegetableCard'
import type { PublicVegetable } from '@/features/catalog/types'
import { complaintsApi } from '@/features/complaints/api'
import { ReportProblemCard } from '@/features/complaints/components/ReportProblemCard'
import CheckoutPage from '@/features/orders/pages/CheckoutPage'
import type { OrderItemResponse } from '@/features/orders/types'
import PricePosterPage from '@/features/price-poster/pages/PricePosterPage'
import { ShopAlertsButton } from '@/features/push/components/ShopAlertsButton'
import { AlertsCard } from '@/features/push/components/AlertsCard'
import { shopRulesApi } from '@/features/shop-rules/api'
import { ShopRulesCard } from '@/features/shop-rules/components/ShopRulesCard'

const drawPoster = vi.hoisted(() => vi.fn())
vi.mock('@/features/price-poster/drawPoster', () => ({ drawPoster, POSTER_MAX_ITEMS: 24 }))

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}

const show = (page: ReactElement) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter>{page}</MemoryRouter>
    </QueryClientProvider>,
  )

const veg = (id: number, nameEn: string, more: Partial<PublicVegetable> = {}): PublicVegetable => ({
  id,
  nameEn,
  category: 'Fruit Vegetables',
  baseUnit: 'KG',
  pricePerUnit: '40.00',
  inStock: true,
  availableStock: '9.000',
  options: [
    { unitId: id * 10, label: '1kg', quantityInBaseUnit: '1', price: '40.00', defaultOption: true },
  ],
  ...more,
})

beforeEach(() => {
  localStorage.clear()
  useCartStore.getState().clearCart()
  useAuthStore.setState({
    user: { userId: 7, fullName: 'Test Person', phone: '9000000007', roles: ['CUSTOMER'] },
    activeRole: 'CUSTOMER',
    isHydrated: true,
  })
})
afterEach(() => {
  vi.unstubAllGlobals()
  Reflect.deleteProperty(navigator, 'serviceWorker')
  vi.restoreAllMocks()
})

/** A phone that can show alerts. */
function fakePhone(permission: NotificationPermission = 'default') {
  let active: object | null = null
  const unsubscribe = vi.fn(async () => {
    active = null
    return true
  })
  const subscribe = vi.fn(async () => {
    active = {
      endpoint: 'https://fcm.googleapis.com/fcm/send/test',
      options: { applicationServerKey: null },
      toJSON: () => ({ keys: { p256dh: 'phone-key', auth: 'phone-secret' } }),
      unsubscribe,
    }
    return active
  })
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: {
      getRegistration: async () => ({
        pushManager: { getSubscription: async () => active, subscribe },
      }),
    },
  })
  vi.stubGlobal('PushManager', class {})
  vi.stubGlobal('Notification', { permission, requestPermission: async () => 'granted' })
  return { subscribe, unsubscribe }
}

describe('phone alerts', () => {
  it('switches the shop alert on, tells the server, and off again', async () => {
    const user = userEvent.setup()
    const phone = fakePhone()
    const sent: { path: string; body: unknown }[] = []
    server.use(
      http.get('*/api/push/key', () => HttpResponse.json({ publicKey: 'AQID' })),
      http.post('*/api/push/:what', async ({ request, params }) => {
        sent.push({ path: String(params.what), body: await request.json() })
        return new HttpResponse(null, { status: 204 })
      }),
    )
    show(<ShopAlertsButton />)
    await user.click(await screen.findByRole('button', { name: 'Turn on alerts' }))
    const on = await screen.findByRole('button', { name: 'Alerts on' })
    expect(phone.subscribe).toHaveBeenCalledWith({
      userVisibleOnly: true,
      applicationServerKey: new Uint8Array([1, 2, 3]),
    })
    expect(sent[0]).toEqual({
      path: 'subscribe',
      body: {
        endpoint: 'https://fcm.googleapis.com/fcm/send/test',
        p256dh: 'phone-key',
        auth: 'phone-secret',
        language: 'en',
        forShop: true,
      },
    })
    expect(sent[1].path).toBe('test')

    await user.click(on)
    await screen.findByRole('button', { name: 'Turn on alerts' })
    expect(sent[2].path).toBe('unsubscribe')
    expect(phone.unsubscribe).toHaveBeenCalled()
  })

  it('stops on this phone when the person logs out', async () => {
    const phone = fakePhone()
    await phone.subscribe()
    localStorage.setItem('tazatokri-alerts-for', '7:me')
    useAuthStore.getState().logout()
    await waitFor(() => expect(phone.unsubscribe).toHaveBeenCalled())
    expect(localStorage.getItem('tazatokri-alerts-for')).toBeNull()
  })

  it('speaks to a rider about deliveries', async () => {
    fakePhone('default')
    show(<AlertsCard onlyWhenOff rider />)
    expect(await screen.findByText(/when you get a new delivery/)).toBeInTheDocument()
    expect(screen.getByRole('switch', { name: 'Delivery alerts on this phone' })).toBeVisible()
  })

  it('says what to do when alerts are blocked, and offers nothing where it cannot work', async () => {
    fakePhone('denied')
    const { unmount } = show(<AlertsCard />)
    expect(await screen.findByText(/blocked for this site/)).toBeInTheDocument()
    unmount()
    show(<AlertsCard onlyWhenOff />)
    await new Promise((done) => setTimeout(done, 50))
    expect(screen.queryByTestId('alerts-card')).toBeNull()
  })

  it('a tapped alert opens only pages of this app', async () => {
    const listeners: Record<string, (event: unknown) => void> = {}
    const openWindow = vi.fn(async () => null)
    const worker = {
      addEventListener: (name: string, run: (event: unknown) => void) => (listeners[name] = run),
      registration: { showNotification: vi.fn(async () => undefined) },
      clients: { matchAll: async () => [], openWindow },
      location: { origin: 'https://shop.example' },
    }
    new Function('self', readFileSync('public/push-sw.js', 'utf8'))(worker)
    const tap = async (url: unknown) => {
      let work: Promise<unknown> = Promise.resolve()
      listeners.notificationclick({
        notification: { close: () => undefined, data: { url } },
        waitUntil: (p: Promise<unknown>) => (work = p),
      })
      await work
      return openWindow.mock.lastCall as unknown
    }
    expect(await tap('/shop/orders/41')).toEqual(['/shop/orders/41'])
    expect(await tap('https://bad.example')).toEqual(['/'])
    expect(await tap('//bad.example')).toEqual(['/'])

    listeners.push({
      data: {
        json: () => ({
          title: 'New order #41',
          body: '2 items',
          url: '/staff/orders',
          tag: 'new-41',
        }),
      },
      waitUntil: () => undefined,
    })
    expect(worker.registration.showNotification).toHaveBeenCalledWith(
      'New order #41',
      expect.objectContaining({ body: '2 items', tag: 'new-41', data: { url: '/staff/orders' } }),
    )
  })
})

describe('price poster', () => {
  it('takes every vegetable in stock, fresh ones first, on as many pictures as it needs', async () => {
    const user = userEvent.setup()
    drawPoster.mockResolvedValue(new Blob(['x']))
    vi.stubGlobal(
      'URL',
      Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: () => undefined }),
    )
    vi.spyOn(catalogApi, 'listPublicVegetables').mockResolvedValue([
      ...Array.from({ length: 25 }, (_, i) => veg(i + 1, `Item ${i + 1}`)),
      veg(40, 'Sold Out', { inStock: false }),
      veg(41, 'Tomato', { nameMr: 'टोमॅटो', arrivedToday: true, pricePerUnit: '35.50' }),
    ])
    show(<PricePosterPage />)
    // 26 vegetables: two pictures of 13, not 24 and 2
    expect(await screen.findAllByTestId('poster-image')).toHaveLength(2)
    expect(drawPoster.mock.calls.map(([list]) => list.length)).toEqual([13, 13])
    expect(drawPoster.mock.calls[1][1].date).toMatch(/2\/2$/)
    const [items, text] = drawPoster.mock.calls[0]
    expect(items[0]).toMatchObject({ name: 'Tomato', price: '₹35.50 / kg' })
    expect(text.title).toBe("Today's fresh prices")
    expect(screen.queryByText('Sold Out')).toBeNull()

    await user.click(screen.getByRole('button', { name: 'मराठी' }))
    await waitFor(() => expect(drawPoster.mock.calls.at(-2)![0][0].name).toBe('टोमॅटो'))
    expect(drawPoster.mock.lastCall![1].title).toBe('आजचे ताजे भाव')

    await user.click(screen.getByRole('button', { name: /None/ }))
    await user.click(screen.getByRole('checkbox', { name: /Tomato/ }))
    await waitFor(() => expect(screen.getAllByTestId('poster-image')).toHaveLength(1))
    expect(drawPoster.mock.lastCall![0]).toHaveLength(1)
  })
})

describe('shop', () => {
  it('shows what arrived today', () => {
    const { unmount } = show(<VegetableCard vegetable={veg(1, 'Tomato', { arrivedToday: true })} />)
    expect(screen.getByText('Arrived today')).toBeInTheDocument()
    unmount()
    show(<VegetableCard vegetable={veg(1, 'Tomato')} />)
    expect(screen.queryByText('Arrived today')).toBeNull()
  })

  it('a problem can be reported with one tap and a photo', async () => {
    const user = userEvent.setup()
    server.use(
      http.get('*/api/customer/orders/77/complaint', () => new HttpResponse(null, { status: 204 })),
    )
    const submit = vi.spyOn(complaintsApi, 'submit').mockResolvedValue({ id: 1 } as never)
    const items = [{ vegetableId: 5, vegetableName: 'Tomato' }] as unknown as OrderItemResponse[]
    show(<ReportProblemCard orderId={77} items={items} />)
    await user.click(await screen.findByRole('button', { name: /report a problem/i }))
    await user.click(screen.getByRole('checkbox', { name: 'Tomato' }))
    await user.upload(
      screen.getByLabelText(/photo of the problem/i),
      new File(['x'], 'p.png', { type: 'image/png' }),
    )
    await user.click(screen.getByRole('button', { name: /send report/i }))
    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(submit).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Weight is less' }))
    await user.click(screen.getByRole('button', { name: /send report/i }))
    await waitFor(() =>
      expect(submit).toHaveBeenCalledWith(77, ['5'], 'Weight is less', expect.any(File)),
    )
  })

  it('tells a new customer about the cash limit before ordering', async () => {
    server.use(
      http.get('*/api/public/store-settings', () =>
        HttpResponse.json({
          storeOpen: true,
          cutoffTime: '18:00',
          minOrder: 100,
          deliveryFee: 30,
          freeDeliveryAbove: 300,
          pincodes: ['411001'],
          onlinePaymentAvailable: true,
        }),
      ),
      http.get('*/api/customer/addresses', () =>
        HttpResponse.json([
          { id: 2, label: 'Home', line1: 'Test Lane 1', pincode: '411001', defaultAddress: true },
        ]),
      ),
      http.get('*/api/my/loyalty', () => HttpResponse.json({ enabled: false, balance: 0 })),
      http.get('*/api/customer/orders/cash-limit', () => HttpResponse.json({ left: 200 })),
    )
    useCartStore.getState().addItem({
      vegetableId: '1',
      unitId: '10',
      count: 5,
      nameEn: 'Tomato',
      unitLabel: '1kg',
      pricePerUnit: '40.00',
      quantityInBaseUnit: '1',
    })
    const user = userEvent.setup()
    show(<CheckoutPage />)
    expect(await screen.findByText(/cash orders can be up to ₹200/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /place order/i })).toBeDisabled()
    await user.click(screen.getByRole('radio', { name: /online/i }))
    expect(screen.queryByText(/cash orders can be up to/)).toBeNull()
  })

  it('the owner sets the cash limit', async () => {
    const user = userEvent.setup()
    const off = { keepKg: 0, keepBunch: 0, keepPiece: 0, useRealWastage: false, firstCashLimit: 0 }
    vi.spyOn(shopRulesApi, 'get').mockResolvedValue(off)
    const save = vi.spyOn(shopRulesApi, 'save').mockResolvedValue(off)
    show(<ShopRulesCard />)
    const field = await screen.findByLabelText(/Cash limit for new customers/)
    await user.clear(field)
    await user.type(field, '500')
    await user.click(screen.getByRole('button', { name: 'Save rules' }))
    await waitFor(() => expect(save.mock.lastCall?.[0]).toMatchObject({ firstCashLimit: '500' }))
  })
})
