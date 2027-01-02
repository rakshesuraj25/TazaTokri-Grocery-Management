import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom'
import i18n from '@/i18n'
import { useAuthStore } from '@/features/auth/store'
import { CartContents } from '@/features/cart/components/CartContents'
import { useCartStore } from '@/features/cart/store'
import CheckoutPage from '@/features/orders/pages/CheckoutPage'
import CustomerOrdersPage from '@/features/orders/pages/CustomerOrdersPage'
import type { IfUnavailable, OrderResponse, PlaceOrderRequest } from '@/features/orders/types'
import { server } from '@/mocks/server'

function Cart() {
  const navigate = useNavigate()
  return <CartContents onCheckout={() => navigate('/shop/checkout')} />
}

function show(path: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/shop" element={<Cart />} />
          <Route path="/shop/checkout" element={<CheckoutPage />} />
          <Route path="/shop/orders" element={<CustomerOrdersPage />} />
          <Route path="/shop/orders/:id" element={<p>Order placed</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(async () => {
  await i18n.changeLanguage('en')
  useAuthStore.setState({
    user: { userId: 1, fullName: 'Test Buyer', phone: '9000000001', roles: ['CUSTOMER'] },
    activeRole: 'CUSTOMER',
    isHydrated: true,
  })
  server.use(
    http.get('*/api/public/vegetables', () => HttpResponse.json([])),
    http.get('*/api/public/vegetables/together', () => HttpResponse.json([])),
  )
})

it('puts a vegetable back that was taken out of the cart by mistake', async () => {
  const user = userEvent.setup()
  useCartStore.getState().clearCart()
  useCartStore.getState().addItem({
    vegetableId: '1',
    unitId: '1',
    count: 3,
    nameEn: 'Tomato',
    unitLabel: '1 kg',
    pricePerUnit: '100.00',
    quantityInBaseUnit: '1',
  })
  show('/shop')
  await user.click(screen.getByRole('button', { name: 'Delete' }))
  expect(useCartStore.getState().items).toEqual([])
  expect(screen.getByText('Tomato removed')).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Undo' }))
  expect(useCartStore.getState().items).toMatchObject([{ vegetableId: '1', count: 3 }])
  expect(screen.queryByText('Tomato removed')).toBeNull()
})

describe('what to do when a vegetable runs out', () => {
  let sent: PlaceOrderRequest[]

  beforeEach(() => {
    sent = []
    useCartStore.getState().clearCart()
    useCartStore.getState().addItem({
      vegetableId: '1',
      unitId: '1',
      count: 2,
      nameEn: 'Tomato',
      unitLabel: '1 kg',
      pricePerUnit: '100.00',
      quantityInBaseUnit: '1',
    })
    server.use(
      http.get('*/api/public/store-settings', () =>
        HttpResponse.json({
          storeOpen: true,
          cutoffTime: '18:00',
          minOrder: 150,
          deliveryFee: 30,
          freeDeliveryAbove: 300,
          pincodes: ['411026'],
        }),
      ),
      http.get('*/api/customer/addresses', () =>
        HttpResponse.json([
          { id: 1, label: 'Home', line1: 'Test Lane 1', pincode: '411026', defaultAddress: true },
        ]),
      ),
      http.get('*/api/customer/orders/cash-limit', () => HttpResponse.json({ left: null })),
      http.get('*/api/my/loyalty', () => HttpResponse.json({ enabled: false, balance: 0 })),
      http.post('*/api/customer/orders', async ({ request }) => {
        sent.push((await request.json()) as PlaceOrderRequest)
        return HttpResponse.json({ id: 501, status: 'PLACED' }, { status: 201 })
      }),
    )
  })

  const answers = () =>
    within(screen.getByRole('radiogroup', { name: i18n.t('ifUnavailable.title') }))
  const choice = (value: IfUnavailable) =>
    answers().getByRole('radio', {
      name: (text) => text.startsWith(i18n.t(`ifUnavailable.choice.${value}`)),
    })
  async function placeOrder(user: ReturnType<typeof userEvent.setup>) {
    const button = screen.getByRole('button', { name: new RegExp(i18n.t('checkout.placeOrder')) })
    await waitFor(() => expect(button).toBeEnabled())
    await user.click(button)
    await screen.findByText('Order placed')
  }

  it.each(['en', 'mr', 'hi'])(
    'is chosen in the cart and goes with the order (%s)',
    async (lang) => {
      await i18n.changeLanguage(lang)
      const user = userEvent.setup()
      show('/shop')
      expect(answers().getAllByRole('radio')).toHaveLength(3)
      expect(choice('REMOVE')).toBeChecked()
      expect(choice('REPLACE')).toHaveTextContent(i18n.t('ifUnavailable.hint.REPLACE'))
      await user.click(choice('CALL'))
      expect(choice('CALL')).toBeChecked()

      await user.click(screen.getByRole('button', { name: i18n.t('cart.proceedToCheckout') }))
      await screen.findByText('Home')
      expect(answers().getAllByRole('radio')).toHaveLength(1)
      expect(choice('CALL')).toBeChecked()

      await placeOrder(user)
      expect(sent.map((order) => order.ifUnavailable)).toEqual(['CALL'])
      expect(useCartStore.getState().ifUnavailable).toBeNull()
    },
  )

  it('is asked at checkout, as before, when the customer did not choose in the cart', async () => {
    const user = userEvent.setup()
    show('/shop/checkout')
    await screen.findByText('Home')
    expect(answers().getAllByRole('radio')).toHaveLength(3)
    expect(choice('REMOVE')).toBeChecked()
    await placeOrder(user)
    expect(sent.map((order) => order.ifUnavailable)).toEqual(['REMOVE'])
  })

  it('can still be changed at checkout', async () => {
    const user = userEvent.setup()
    useCartStore.getState().setIfUnavailable('CALL')
    show('/shop/checkout')
    await screen.findByText('Home')
    const card = screen.getByRole('radiogroup', { name: i18n.t('ifUnavailable.title') })
    await user.click(within(card.parentElement!).getByRole('button', { name: 'Change' }))
    expect(answers().getAllByRole('radio')).toHaveLength(3)
    await user.click(choice('REPLACE'))
    expect(answers().getAllByRole('radio')).toHaveLength(3)
    await placeOrder(user)
    expect(sent.map((order) => order.ifUnavailable)).toEqual(['REPLACE'])
  })

  it('is saved with the cart, and a cart saved by an older app still opens', async () => {
    useCartStore.getState().setIfUnavailable('REPLACE')
    const saved = localStorage.getItem('tazatokri-cart')!
    const reopenWith = async (text: string) => {
      useCartStore.setState({ items: [], ifUnavailable: null })
      localStorage.setItem('tazatokri-cart', text)
      await useCartStore.persist.rehydrate()
      return useCartStore.getState()
    }
    expect(await reopenWith(saved)).toMatchObject({
      items: [{ nameEn: 'Tomato' }],
      ifUnavailable: 'REPLACE',
    })
    const older = JSON.parse(saved) as { state: { ifUnavailable?: string } }
    delete older.state.ifUnavailable
    expect(await reopenWith(JSON.stringify(older))).toMatchObject({
      items: [{ nameEn: 'Tomato' }],
      ifUnavailable: null,
    })
  })
})

describe('search in past orders', () => {
  const order = (id: number, ...vegetables: string[]): OrderResponse => ({
    id,
    status: 'DELIVERED',
    paymentMethod: 'COD',
    deliveryDate: '2026-12-01',
    deliveryAddress: 'Test Lane 1',
    deliveryPincode: '411026',
    subtotal: '200',
    deliveryFee: '30',
    estimatedTotal: '230',
    finalTotal: '230',
    createdAt: '2026-12-01T09:00:00',
    items: vegetables.map((vegetableName, i) => ({
      vegetableId: i + 1,
      vegetableName,
      quantity: '1',
      unitPrice: '20',
      estimatedLineTotal: '20',
      actualQuantity: '1',
      finalLineTotal: '20',
    })),
  })
  // Made-up orders, newest first. Only the oldest one has okra, as its last vegetable.
  const OLDEST = order(1001, 'Onion', 'Tomato', 'Potato', 'Garlic', 'Ginger', 'Lemon', 'Okra')
  const ORDERS = [
    ...Array.from({ length: 44 }, (_, i) => order(1045 - i, 'Onion', 'Tomato')),
    OLDEST,
  ]
  let asked: string[]

  /** Sends parts of 20 like the real server, which does the searching (see OrderSearchRealMySqlTest). */
  beforeEach(() => {
    asked = []
    server.use(
      http.get('*/api/customer/orders', ({ request }) => {
        const params = new URL(request.url).searchParams
        const page = Number(params.get('page'))
        const q = params.get('q')
        asked.push(`${q ?? 'all'} ${page}`)
        if (q === 'broken') return new HttpResponse(null, { status: 500 })
        const found =
          q === null
            ? ORDERS
            : ['okra', 'भेंडी', 'भिंडी'].includes(q)
              ? [OLDEST]
              : ORDERS.filter((o) => String(o.id) === q)
        return HttpResponse.json(found.slice(page * 20, page * 20 + 20))
      }),
    )
  })

  const box = () => screen.findByRole('searchbox', { name: i18n.t('orders.searchHint') })
  // The search waits a moment after the last letter before it asks the server.
  const findOrder = (id: number) =>
    screen.findByRole('heading', { name: `#${id}` }, { timeout: 4000 })
  const orderShown = (id: number) => screen.queryByRole('heading', { name: `#${id}` })

  it.each([
    ['en', 'okra', 'Okra'],
    ['mr', 'भेंडी', 'भेंडी'],
    ['hi', 'भिंडी', 'भिंडी'],
  ])('finds an order that is not loaded yet (%s)', async (lang, words, name) => {
    await i18n.changeLanguage(lang)
    const user = userEvent.setup()
    show('/shop/orders')
    const input = await box()
    expect(orderShown(1045)).toBeVisible()
    expect(orderShown(1001)).toBeNull()

    await user.type(input, ` ${words} `)
    expect(await findOrder(1001)).toBeVisible()
    expect(orderShown(1045)).toBeNull()
    expect(asked).toEqual(['all 0', `${words} 0`])
    // The box is the same one, so the keyboard of a phone stays open.
    expect(input).toHaveFocus()

    // Okra is the seventh vegetable, but it was searched for: now it is the first one and bold.
    const found = screen.getByText(name, { selector: 'strong' })
    expect(found.parentElement!.textContent).toMatch(new RegExp(`^${name}, `))
  })

  it('finds an order by its number', async () => {
    const user = userEvent.setup()
    show('/shop/orders')
    await user.type(await box(), '1007')
    expect(await findOrder(1007)).toBeVisible()
    expect(orderShown(1045)).toBeNull()
  })

  it('says when nothing fits, and one press brings all orders back', async () => {
    const user = userEvent.setup()
    show('/shop/orders')
    const input = await box()
    await user.type(input, 'mango')
    expect(await screen.findByText('No results found', undefined, { timeout: 4000 })).toBeVisible()
    expect(screen.queryByText('No orders yet')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(await findOrder(1045)).toBeVisible()
    expect(input).toHaveValue('')
  })

  it('keeps the search box when the server cannot answer', async () => {
    const user = userEvent.setup()
    show('/shop/orders')
    const input = await box()
    await user.type(input, 'broken')
    expect(
      await screen.findByRole('button', { name: i18n.t('common.retry') }, { timeout: 4000 }),
    ).toBeVisible()
    await user.clear(input)
    expect(await findOrder(1045)).toBeVisible()
  })

  it('has nothing to search for a customer without orders', async () => {
    server.use(http.get('*/api/customer/orders', () => HttpResponse.json([])))
    show('/shop/orders')
    expect(await screen.findByText('No orders yet')).toBeVisible()
    expect(screen.queryByRole('searchbox')).toBeNull()
  })
})
