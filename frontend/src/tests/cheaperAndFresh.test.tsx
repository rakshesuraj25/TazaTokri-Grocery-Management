import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { MemoryRouter } from 'react-router-dom'
import i18n from '@/i18n'
import { useAuthStore } from '@/features/auth/store'
import { CartContents } from '@/features/cart/components/CartContents'
import { useCartStore } from '@/features/cart/store'
import { FreeDeliverySign } from '@/features/catalog/components/FreeDeliverySign'
import { VegetableCard } from '@/features/catalog/components/VegetableCard'
import ShopPage from '@/features/catalog/pages/ShopPage'
import type { PublicVegetable } from '@/features/catalog/types'
import { KeepFreshCard } from '@/features/orders/components/KeepFreshCard'
import { keepFresh } from '@/features/orders/keepFresh'
import type { OrderResponse } from '@/features/orders/types'
import { BoardItem } from '@/features/pricing/components/BoardItem'
import { server } from '@/mocks/server'

const veg = (id: number, nameEn: string, extra: Partial<PublicVegetable> = {}) =>
  ({
    id,
    nameEn,
    category: 'Everyday',
    baseUnit: 'KG',
    pricePerUnit: '40.00',
    inStock: true,
    availableStock: '10',
    options: [
      {
        unitId: id * 10 + 1,
        label: '500g',
        quantityInBaseUnit: '0.5',
        price: '20.00',
        defaultOption: true,
      },
      {
        unitId: id * 10 + 2,
        label: '1kg',
        quantityInBaseUnit: '1',
        price: '40.00',
        defaultOption: false,
      },
    ],
    ...extra,
  }) as PublicVegetable

const rules = {
  storeOpen: true,
  cutoffTime: '18:00',
  minOrder: 150,
  deliveryFee: 30,
  freeDeliveryAbove: 300,
  pincodes: ['411026'],
}

const show = (what: React.ReactNode) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter>{what}</MemoryRouter>
    </QueryClientProvider>,
  )

beforeEach(async () => {
  localStorage.clear()
  await i18n.changeLanguage('en')
  useCartStore.getState().clearCart()
  useAuthStore.setState({ user: null, activeRole: null, isHydrated: true })
  server.use(
    http.get('*/api/public/store-settings', () => HttpResponse.json(rules)),
    http.get('*/api/public/combos', () => HttpResponse.json([])),
    http.get('*/api/public/vegetables/trending', () => HttpResponse.json([])),
    http.get('*/api/public/vegetables/together', () => HttpResponse.json([])),
  )
})
afterEach(() => vi.useRealTimers())

describe('the golden sign of the banner', () => {
  const sign = async (over: object) => {
    server.use(
      http.get('*/api/public/store-settings', () => HttpResponse.json({ ...rules, ...over })),
    )
    show(<FreeDeliverySign />)
    return screen.findByTestId('shop-delivery-strip')
  }

  it('takes its amounts from the settings of the shop', async () => {
    const box = await sign({ freeDeliveryAbove: 450, minOrder: 200, deliveryFee: 25 })
    await waitFor(() => expect(box).toHaveTextContent('₹450'))
    expect(box).toHaveTextContent('₹200')
    expect(box).toHaveTextContent('₹25')
  })

  it('names no amount and no fee when the delivery is always free', async () => {
    const box = await sign({ deliveryFee: 0 })
    await waitFor(() => expect(box).not.toHaveTextContent('₹300'))
    expect(box).toHaveTextContent('₹150')
  })

  it('lets the scooter ride along the whole road, only for the eye', async () => {
    const box = await sign({})
    const ride = within(box).getByTestId('free-delivery-ride')
    expect(ride).toHaveClass('animate-ride', 'inset-x-0')
    expect(ride).toHaveAttribute('aria-hidden')
  })
})

describe('cheaper than yesterday', () => {
  it('shows the old price of the chosen size, crossed out', () => {
    show(<VegetableCard vegetable={veg(1, 'Tomato', { priceBefore: '50.00' })} />)
    expect(screen.getByText('20% cheaper')).toBeInTheDocument()
    expect(screen.getByText('₹25').tagName).toBe('S')
    fireEvent.click(screen.getByRole('radio', { name: '1kg' }))
    expect(screen.getByText('₹50').tagName).toBe('S')
  })

  it.each([
    ['the price did not fall', { priceBefore: null }],
    ['it is sold out', { priceBefore: '50.00', inStock: false }],
  ])('says nothing when %s', (_, extra) => {
    show(<VegetableCard vegetable={veg(1, 'Tomato', extra)} />)
    expect(screen.queryByText(/cheaper/i)).not.toBeInTheDocument()
    expect(document.querySelector('s')).toBeNull()
  })

  it('can be chosen in the shop, and is not offered on a day without lower prices', async () => {
    let list = [veg(1, 'Tomato', { priceBefore: '50.00' }), veg(2, 'Cabbage')]
    server.use(http.get('*/api/public/vegetables', () => HttpResponse.json(list)))
    const page = show(<ShopPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Cheaper now (1)' }))
    expect(screen.getByRole('heading', { name: /Cheaper now/ })).toBeInTheDocument()
    expect(screen.getAllByText('Tomato').length).toBeGreaterThan(0)
    expect(screen.queryByText('Cabbage')).not.toBeInTheDocument()
    page.unmount()

    list = [veg(2, 'Cabbage')]
    show(<ShopPage />)
    expect((await screen.findAllByText('Cabbage')).length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: /Cheaper now/ })).not.toBeInTheDocument()
  })

  it('has room for two signs on the rate board', () => {
    const all = { priceBefore: '50.00', arrivedToday: true }
    show(<BoardItem veg={veg(1, 'Tomato', all)} trending />)
    expect(screen.getByText('Cheaper now')).toBeInTheDocument()
    expect(screen.getByText('Arrived today')).toBeInTheDocument()
    expect(screen.queryByText('Popular')).not.toBeInTheDocument()
  })
})

describe('the delivery day in the cart', () => {
  const line = { vegetableId: '1', unitId: '11', count: 2, nameEn: 'Tomato', unitLabel: '1kg' }

  it.each([
    ['10:00', /today/i],
    ['19:30', /tomorrow/i],
  ])('at %s says when the order comes', async (time, day) => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(`2026-12-26T${time}:00+05:30`) })
    useCartStore.getState().addItem({ ...line, pricePerUnit: '100.00', quantityInBaseUnit: '1' })
    show(<CartContents onCheckout={() => {}} />)
    expect(await screen.findByTestId('cart-delivery-day')).toHaveTextContent(day)
  })

  it('promises nothing while the shop takes no orders', async () => {
    server.use(
      http.get('*/api/public/store-settings', () =>
        HttpResponse.json({ ...rules, storeOpen: false, freeDeliveryAbove: 500 }),
      ),
    )
    useCartStore.getState().addItem({ ...line, pricePerUnit: '100.00', quantityInBaseUnit: '1' })
    show(<CartContents onCheckout={() => {}} />)
    expect(await screen.findByText(/₹300/)).toBeInTheDocument() // the shop's own rules have arrived
    expect(screen.queryByTestId('cart-delivery-day')).not.toBeInTheDocument()
  })
})

describe('keeping vegetables fresh', () => {
  it('knows the right way for each kind', () => {
    const wayOf = (name: string) => keepFresh([name])[0].way
    expect(
      ['Fenugreek (Methi)', 'Spring Onion', 'Green Garlic', 'Curry Leaves'].map(wayOf),
    ).toEqual(Array(4).fill('LEAFY'))
    expect(['Onion (Kanda)', 'Sweet Potato (Ratale)', 'Colocasia Root (Arvi)'].map(wayOf)).toEqual(
      Array(3).fill('DRY_AND_DARK'),
    )
    expect(wayOf('Carrot (Gajar)')).toBe('TOPS')
    expect(wayOf('Cherry Tomato')).toBe('OUTSIDE')
    expect(wayOf('Green Peas (Matar)')).toBe('SOON')
    expect(wayOf('Pumpkin (Bhopla)')).toBe('CUT_PIECE')
    expect(wayOf('Bajji Chilli (Bhavnagri)')).toBe('CLOSED_BOX')
    expect(wayOf('Cauliflower')).toBe('FRIDGE')
    expect(wayOf('A new vegetable')).toBe('FRIDGE')
  })

  const order = (extra: Partial<OrderResponse>) =>
    ({
      id: 5,
      status: 'DELIVERED',
      deliveryDate: '2026-12-26',
      items: ['Spinach (Palak)', 'Tomato', 'Spinach (Palak)', 'Mint (Pudina)'].map((name, i) => ({
        vegetableId: i,
        vegetableName: name,
      })),
      ...extra,
    }) as OrderResponse

  it('gives tips only for what was bought, once each', () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-28T10:00:00+05:30') })
    show(<KeepFreshCard order={order({})} />)
    const tips = screen.getAllByRole('listitem')
    expect(tips).toHaveLength(2)
    expect(within(tips[0]).getByText(/^Spinach.*, Mint/)).toBeInTheDocument()
    expect(tips[0]).toHaveTextContent('Do not wash them yet')
    expect(tips[1]).toHaveTextContent('Tomato')
  })

  it.each([
    ['before the delivery', { status: 'OUT_FOR_DELIVERY' as const }],
    ['a week later', { deliveryDate: '2026-12-21' }],
  ])('stays away %s', (_, extra) => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-28T10:00:00+05:30') })
    show(<KeepFreshCard order={order(extra)} />)
    expect(screen.queryByText('How to keep them fresh')).not.toBeInTheDocument()
  })
})
