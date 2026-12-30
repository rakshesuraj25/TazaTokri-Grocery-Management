import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, expect, it, vi } from 'vitest'
import { byDay, sortOrders } from '@/features/orders/orderList'
import type { OrderResponse } from '@/features/orders/types'
import StaffOrdersPage from '@/features/orders/pages/StaffOrdersPage'
import { addDaysIST, todayIST } from '@/lib/dates'

const useStaffOrders = vi.hoisted(() => vi.fn())
vi.mock('@/features/orders/hooks', async (original) => ({
  ...(await original<object>()),
  useStaffOrders,
}))
vi.mock('@/features/orders/useOrderLiveUpdates', () => ({ useOrderLiveUpdates: () => {} }))
vi.mock('@/features/catalog/hooks', async (original) => ({
  ...(await original<object>()),
  useStaffCatalog: () => ({ data: [] }),
}))

const today = todayIST()
const order = (id: number, more: Partial<OrderResponse>) =>
  ({
    id,
    status: 'PLACED',
    deliveryDate: today,
    deliveryFrom: '17:00',
    deliveryTo: '20:00',
    deliveryAddress: 'Flat 1, Sample Lane',
    deliveryPincode: '411026',
    paymentMethod: 'COD',
    paymentStatus: null,
    estimatedTotal: '200',
    finalTotal: null,
    createdAt: `2026-01-05T10:0${id}:00`,
    items: [],
    ...more,
  }) as unknown as OrderResponse

const ORDERS = [
  order(5, { status: 'DELIVERED' }),
  order(4, { deliveryDate: addDaysIST(today, 1), deliveryFrom: '08:00' }),
  order(3, { status: 'CONFIRMED' }),
  order(2, {}),
  order(1, { deliveryDate: addDaysIST(today, -1), status: 'PACKED' }),
]
const ids = (list: OrderResponse[]) => list.map((o) => o.id)

beforeEach(() => {
  localStorage.clear()
  useStaffOrders.mockImplementation(({ open }: { open?: boolean }) => ({
    data: open ? ORDERS.slice(1) : ORDERS.filter((o) => o.deliveryDate === today),
  }))
})

function show(address = '/staff/orders') {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[address]}>
        <StaffOrdersPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}
const shown = () => screen.getAllByText(/^#\d$/).map((el) => el.textContent)
const chip = (name: RegExp) => screen.getByRole('button', { name })

it('keeps one fixed order: first come, first served, finished orders last', () => {
  expect(ids(sortOrders(ORDERS, 'DELIVERY'))).toEqual([1, 2, 3, 4, 5])
  expect(ids(sortOrders(ORDERS, 'OLDEST'))).toEqual([1, 2, 3, 4, 5])
  expect(ids(sortOrders(ORDERS, 'NEWEST'))).toEqual([4, 3, 2, 1, 5])
  // Confirming order 2 must not move it.
  const later = ORDERS.map((o) => (o.id === 2 ? { ...o, status: 'CONFIRMED' as const } : o))
  expect(ids(sortOrders(later, 'DELIVERY'))).toEqual([1, 2, 3, 4, 5])
  expect(byDay(sortOrders(ORDERS.slice(1), 'DELIVERY')).map((d) => ids(d.orders))).toEqual([
    [1],
    [2, 3],
    [4],
  ])
})

it('puts a heading over every day, and shows with one tap what must be confirmed', () => {
  show()
  expect(screen.getAllByTestId('order-day').map((h) => h.textContent)).toEqual([
    expect.stringMatching(/^Late.*1$/),
    'Today2',
    'Tomorrow1',
  ])
  expect(shown()).toEqual(['#1', '#2', '#3', '#4'])
  fireEvent.click(chip(/^To confirm \(2\)/))
  expect(shown()).toEqual(['#2', '#4'])
  fireEvent.click(chip(/^To pack \(1\)/))
  expect(shown()).toEqual(['#3'])
})

it('remembers the sort order on this device', () => {
  const first = show()
  fireEvent.change(screen.getByRole('combobox', { name: 'Sort' }), { target: { value: 'NEWEST' } })
  expect(shown()).toEqual(['#4', '#3', '#2', '#1'])
  first.unmount()
  show()
  expect(shown()).toEqual(['#4', '#3', '#2', '#1'])
})

it('opens with the day and the step of its address', () => {
  show(`/staff/orders?day=${today}&step=DELIVERED`)
  expect(chip(/^Today/)).toHaveAttribute('aria-pressed', 'true')
  expect(chip(/^Delivered \(1\)/)).toHaveAttribute('aria-pressed', 'true')
  expect(shown()).toEqual(['#5'])
})
