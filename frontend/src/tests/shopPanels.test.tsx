import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import i18n from '@/i18n'
import { CustomerLayout } from '@/components/layout/CustomerLayout'
import { useAuthStore } from '@/features/auth/store'
import { useCartStore } from '@/features/cart/store'
import { VegetableCard } from '@/features/catalog/components/VegetableCard'
import ShopPage from '@/features/catalog/pages/ShopPage'
import { sortPublicVegetables } from '@/features/catalog/shopHelpers'
import type { PublicVegetable } from '@/features/catalog/types'
import { server } from '@/mocks/server'

const veg = (id: number, nameEn: string, extra: Partial<PublicVegetable> = {}) =>
  ({
    id,
    nameEn,
    nameMr: `${nameEn} mr`,
    nameHi: `${nameEn} hi`,
    category: 'Everyday',
    baseUnit: 'KG',
    pricePerUnit: '40.00',
    inStock: true,
    availableStock: '10',
    options: [
      ['500g', '0.5', '20.00'],
      ['1kg', '1', '40.00'],
    ].map(([label, quantityInBaseUnit, price], i) => ({
      unitId: id * 10 + i,
      label,
      quantityInBaseUnit,
      price,
      defaultOption: i === 0,
    })),
    ...extra,
  }) as PublicVegetable

const CATALOG = [veg(1, 'Tomato'), veg(2, 'Onion'), veg(3, 'Potato')]

function Where() {
  const { pathname, search } = useLocation()
  return <output data-testid="where">{pathname + search}</output>
}

const show = (what: React.ReactNode, at: string[] = ['/shop']) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter initialEntries={at}>
        {what}
        <Where />
      </MemoryRouter>
    </QueryClientProvider>,
  )

/** The shop in its layout, as a guest sees it. */
const openShop = (at = '/shop') =>
  show(
    <Routes>
      <Route element={<CustomerLayout />}>
        <Route path="/shop" element={<ShopPage />} />
        <Route path="/login" element={<p>login page</p>} />
        <Route path="/shop/orders" element={<p>orders page</p>} />
      </Route>
    </Routes>,
    [at],
  )

const where = () => screen.getByTestId('where').textContent
const cart = () => useCartStore.getState().items.map((i) => [i.nameEn, i.unitLabel, i.count])

afterEach(() => void vi.useRealTimers())

beforeEach(async () => {
  // The dishes of the day change every day, so the day is fixed.
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-01-01T10:00:00+05:30') })
  localStorage.clear()
  await i18n.changeLanguage('en')
  useCartStore.getState().clearCart()
  useAuthStore.setState({ user: null, activeRole: null, isHydrated: true })
  server.use(
    http.get('*/api/public/store-settings', () =>
      HttpResponse.json({
        storeOpen: true,
        cutoffTime: '18:00',
        minOrder: 100,
        deliveryFee: 30,
        freeDeliveryAbove: 300,
        pincodes: [],
      }),
    ),
    http.get('*/api/public/combos', () => HttpResponse.json([])),
    http.get('*/api/public/vegetables', () => HttpResponse.json(CATALOG)),
    http.get('*/api/public/vegetables/trending', () => HttpResponse.json([2])),
    http.get('*/api/public/vegetables/together', () => HttpResponse.json([])),
  )
})

describe('the details of a vegetable', () => {
  it('open from its card, stand in the address, and close with "back"', async () => {
    openShop()
    fireEvent.click((await screen.findAllByRole('button', { name: 'Tomato' }))[0])
    const panel = within(await screen.findByRole('dialog', { name: 'Tomato' }))
    expect(where()).toBe('/shop?veg=1')
    expect(panel.getByText('Tomato mr · Tomato hi')).toBeInTheDocument()
    expect(panel.getByText(/away from the sun/)).toBeInTheDocument()

    fireEvent.click(panel.getByRole('radio', { name: /1kg.*₹40/ }))
    fireEvent.click(panel.getByRole('button', { name: /^Add/ }))
    expect(cart()).toEqual([['Tomato', '1kg', 1]])

    fireEvent.click(panel.getByRole('button', { name: /close/i }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(where()).toBe('/shop')
  })

  it('open from a link that somebody sent, and closing stays in the shop', async () => {
    openShop('/shop?veg=2')
    const panel = await screen.findByRole('dialog', { name: 'Onion' })
    fireEvent.click(within(panel).getByRole('button', { name: /close/i }))
    await waitFor(() => expect(where()).toBe('/shop'))
  })

  it('lead to a dish with this vegetable', async () => {
    openShop('/shop?veg=3')
    const panel = within(await screen.findByRole('dialog', { name: 'Potato' }))
    fireEvent.click(panel.getByTestId('dish-batata-bhaji'))
    expect(await screen.findByRole('dialog', { name: 'Batata bhaji' })).toBeInTheDocument()
    expect(where()).toBe('/shop?dish=batata-bhaji')
  })

  it('stay away when the vegetable is not for sale any more', async () => {
    openShop('/shop?veg=99')
    expect((await screen.findAllByText('Tomato')).length).toBeGreaterThan(0)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})

describe('the card of a vegetable', () => {
  it('compares sizes by the price of a kilo', () => {
    show(<VegetableCard vegetable={veg(1, 'Tomato')} />)
    expect(screen.getByText(/₹40\/kg/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('radio', { name: '1kg' }))
    expect(screen.queryByText(/₹40\/kg/)).not.toBeInTheDocument()
  })

  it('shows no kilo price for a bunch', () => {
    show(<VegetableCard vegetable={veg(1, 'Mint', { baseUnit: 'BUNCH' })} />)
    expect(screen.queryByText(/₹40\/kg/)).not.toBeInTheDocument()
  })

  it('tells that another size of it is in the cart', () => {
    show(<VegetableCard vegetable={veg(1, 'Tomato')} />)
    fireEvent.click(screen.getByRole('button', { name: /^Add/ }))
    fireEvent.click(screen.getByRole('radio', { name: '1kg' }))
    expect(screen.getByRole('radio', { name: '500g, In your tokri' })).toBeInTheDocument()
  })
})

describe('the cart', () => {
  it('opens for a guest without a login, also from another page', async () => {
    openShop('/shop/orders')
    const menu = within(screen.getByTestId('customer-mobile-nav'))
    fireEvent.click(menu.getByRole('link', { name: 'Tokri' }))
    expect(await screen.findByRole('dialog', { name: 'Your tokri' })).toBeInTheDocument()
    expect(where()).toBe('/shop?cart=1')
  })

  it('helps when it is empty: what others buy, and the shopping list', async () => {
    openShop('/shop?cart=1')
    const panel = within(await screen.findByRole('dialog', { name: 'Your tokri' }))
    expect(await panel.findByRole('button', { name: /shopping list/i })).toBeInTheDocument()
    fireEvent.click(await panel.findByTestId('cart-trending-add-2'))
    expect(cart()).toEqual([['Onion', '500g', 1]])
    expect(panel.queryByText('Your tokri is empty')).not.toBeInTheDocument()
  })

  it('shows the dishes of the day when it is empty, and "back" leads from a dish to the shop', async () => {
    openShop()
    await screen.findAllByText('Tomato')
    const menu = within(screen.getByTestId('customer-mobile-nav'))
    fireEvent.click(menu.getByRole('link', { name: 'Tokri' }))
    const panel = within(await screen.findByRole('dialog', { name: 'Your tokri' }))
    fireEvent.click(await panel.findByTestId('dish-batata-bhaji'))

    const dish = await screen.findByRole('dialog', { name: 'Batata bhaji' })
    expect(where()).toBe('/shop?dish=batata-bhaji')
    expect(screen.queryByRole('dialog', { name: 'Your tokri' })).not.toBeInTheDocument()
    fireEvent.click(within(dish).getByRole('button', { name: /^Add \d/ }))
    expect(cart().length).toBeGreaterThan(0)
    await waitFor(() => expect(where()).toBe('/shop'))

    fireEvent.click(menu.getByRole('link', { name: /Tokri$/ }))
    const full = within(await screen.findByRole('dialog', { name: 'Your tokri' }))
    expect(full.queryByTestId('dish-shelf')).not.toBeInTheDocument()
  })

  it('reminds a customer of what they usually take, and names nothing twice', async () => {
    const order = (id: number, vegetableIds: number[]) => ({
      id,
      status: 'DELIVERED',
      createdAt: `2026-12-0${id}T09:00:00`,
      items: vegetableIds.map((vegetableId) => ({ vegetableId, quantity: '1' })),
    })
    server.use(
      http.get('*/api/customer/orders', () =>
        HttpResponse.json([order(1, [1, 2]), order(2, [1, 2]), order(3, [2])]),
      ),
      http.get('*/api/public/vegetables/together', () => HttpResponse.json([2, 3])),
    )
    useAuthStore.setState({
      user: { userId: 5, fullName: 'Sample', phone: '9000000001', roles: ['CUSTOMER'] },
      token: 'test-token',
      activeRole: 'CUSTOMER',
    } as never)
    useCartStore.getState().addItem({
      vegetableId: '1',
      unitId: '10',
      count: 1,
      nameEn: 'Tomato',
      unitLabel: '500g',
      pricePerUnit: '20.00',
      quantityInBaseUnit: '0.5',
    })
    openShop('/shop?cart=1')
    const panel = within(await screen.findByRole('dialog', { name: 'Your tokri' }))
    expect(await panel.findByText('You usually take these too')).toBeInTheDocument()
    expect(await panel.findByTestId('together-add-3')).toBeInTheDocument()
    expect(panel.getByTestId('cart-usual-add-2')).toBeInTheDocument()
    expect(panel.queryByTestId('cart-usual-add-1')).not.toBeInTheDocument()
    expect(panel.queryByTestId('together-add-2')).not.toBeInTheDocument()
  })

  it('shows on every screen how far it is to free delivery', async () => {
    openShop()
    await screen.findAllByText('Tomato')
    expect(document.querySelector('[data-cart-bar]')).toBeNull()

    fireEvent.click(screen.getAllByRole('button', { name: /^Add/ })[0])
    const bar = document.querySelector<HTMLElement>('[data-cart-bar]')!
    expect(bar).toHaveTextContent('See my tokri (1)')
    expect(bar).toHaveTextContent('Add ₹80 more')
    expect(within(bar).getByTestId('cart-bar-progress')).toHaveStyle({ width: '20%' })

    const [line] = useCartStore.getState().items
    useCartStore.getState().updateCount(line.vegetableId, line.unitId, 15)
    await waitFor(() =>
      expect(within(bar).getByTestId('cart-bar-progress')).toHaveStyle({ width: '100%' }),
    )
  })
})

describe('finding something in the shop', () => {
  const search = async (text: string) => {
    openShop()
    await screen.findAllByText('Tomato')
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: text } })
  }

  it('finds a dish by its name when no vegetable is called like that', async () => {
    await search('pohe')
    expect(screen.getByRole('heading', { name: 'Dishes' })).toBeInTheDocument()
    expect(screen.getByTestId('dish-pohe')).toHaveTextContent('Kanda batata pohe')
    expect(screen.queryByText('No results found')).not.toBeInTheDocument()
    expect(screen.queryByText('0 items')).not.toBeInTheDocument()
  })

  it('shows below the one vegetable that was found what to cook with it', async () => {
    await search('potato')
    expect(screen.getByTestId('dish-batata-vada')).toBeInTheDocument()
  })

  it('says how many vegetables there are in all', async () => {
    openShop()
    expect(await screen.findByRole('button', { name: 'All (3)' })).toBeInTheDocument()
  })

  it('keeps what is sold out at the end, whatever the order', () => {
    const soldOut = veg(4, 'Amla', { inStock: false, pricePerUnit: '10.00' })
    for (const order of ['name', 'priceAsc', 'priceDesc'] as const) {
      const sorted = sortPublicVegetables([soldOut, ...CATALOG], order, (v) => v.nameEn)
      expect(sorted.at(-1)?.nameEn, order).toBe('Amla')
    }
  })
})
