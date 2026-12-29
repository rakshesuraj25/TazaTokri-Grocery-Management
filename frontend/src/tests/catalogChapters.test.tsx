import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { MemoryRouter } from 'react-router-dom'
import i18n from '@/i18n'
import { useAuthStore } from '@/features/auth/store'
import CatalogPage from '@/features/catalog/pages/CatalogPage'
import { deliveryDayText, isAlwaysNextDay } from '@/features/settings/deliveryDay'
import { server } from '@/mocks/server'

const LEAFY = 'Leafy Greens'
const EVERYDAY = 'Everyday Vegetables'

/** id, name, category, price, stock, available today */
const SHOP = [
  [1, 'Tomato', EVERYDAY, '40.00', '12', true],
  [2, 'Spinach', LEAFY, '20.00', '3', true],
  [3, 'Okra', EVERYDAY, '60.00', '8', false],
  [4, 'Fenugreek', LEAFY, '25.00', '0', true],
  [5, 'Broccoli', EVERYDAY, null, '0', true],
] as const

const showCatalog = (role: 'OWNER' | 'STAFF') => {
  useAuthStore.setState({
    activeRole: role,
    isHydrated: true,
    user: { userId: 1, fullName: 'Test Person', phone: '9000000000', roles: [role] },
  })
  server.use(
    http.get('*/api/vegetables', () =>
      HttpResponse.json(
        SHOP.map(([id, nameEn, categoryName, , , available]) => ({
          id,
          nameEn,
          categoryId: 1,
          categoryName,
          baseUnit: 'KG',
          active: true,
          available,
          units: [{ id, label: '1kg', quantityInBaseUnit: '1', defaultOption: true }],
        })),
      ),
    ),
    http.get('*/api/staff/catalog', () =>
      HttpResponse.json(
        SHOP.map(([id, nameEn, category, pricePerUnit, stock, available]) => ({
          id,
          nameEn,
          category,
          baseUnit: 'KG',
          pricePerUnit,
          stock,
          available,
          options: [],
        })),
      ),
    ),
  )
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter>
        <CatalogPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

const headings = (level: number) =>
  screen.getAllByRole('heading', { level }).map((heading) => heading.textContent)

beforeEach(async () => {
  await i18n.changeLanguage('en')
})

afterEach(() => {
  vi.useRealTimers()
  useAuthStore.setState({ user: null, activeRole: null })
})

describe('the catalog in chapters', () => {
  it('groups the vegetables and puts what is not sold yet at the end', async () => {
    showCatalog('OWNER')
    await screen.findByRole('heading', { name: 'Not sold yet' })
    expect(headings(2)).toEqual([EVERYDAY, LEAFY, 'Not sold yet'])
    expect(headings(3)).toEqual(['Tomato', 'Okra', 'Spinach', 'Fenugreek', 'Broccoli'])
  })

  it('says on every filter how many there are, and shows exactly those', async () => {
    showCatalog('OWNER')
    await screen.findByRole('heading', { name: 'Not sold yet' })
    const filters = screen.getByRole('group', { name: 'Status' })
    for (const name of [
      'All (5)',
      'Available today (4)',
      'In stock but hidden (1)',
      'Out of stock (1)',
      'No price (1)',
    ])
      expect(within(filters).getByRole('button', { name })).toBeInTheDocument()

    fireEvent.click(within(filters).getByRole('button', { name: 'In stock but hidden (1)' }))
    expect(headings(3)).toEqual(['Okra'])
    expect(screen.getByText('"Available today" is off')).toBeInTheDocument()

    fireEvent.click(within(filters).getByRole('button', { name: 'Out of stock (1)' }))
    expect(headings(3)).toEqual(['Fenugreek'])
  })

  it('leads the owner from the stock to its keys, and staff not', async () => {
    showCatalog('OWNER')
    expect(
      await screen.findByRole('link', { name: 'Change price and stock: Tomato' }),
    ).toHaveAttribute('href', '/staff/quick-entry?for=prices&only=1')
  })

  it('gives staff no way to change prices', async () => {
    showCatalog('STAFF')
    await screen.findByRole('heading', { name: 'Tomato' })
    expect(screen.queryByRole('link', { name: /Change price and stock/ })).toBeNull()
  })
})

describe('when an order placed now comes', () => {
  const at = (time: string) => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(`2026-12-29T${time}:00+05:30`))
  }

  it('names the last time while it is not over', () => {
    at('09:00')
    expect(deliveryDayText({ cutoffTime: '18:00' }, i18n.t)).toBe(
      'Order before 6 PM for delivery today',
    )
  })

  it('names tomorrow and its date after that', () => {
    at('19:30')
    expect(deliveryDayText({ cutoffTime: '18:00' }, i18n.t)).toBe(
      'Order now, and it comes tomorrow, 30 Dec',
    )
  })

  it('does not speak of midnight when every order comes the next day', () => {
    at('09:00')
    expect(isAlwaysNextDay('00:00')).toBe(true)
    expect(deliveryDayText({ cutoffTime: '00:00' }, i18n.t)).toBe(
      'Order now, and it comes tomorrow, 30 Dec',
    )
  })
})
