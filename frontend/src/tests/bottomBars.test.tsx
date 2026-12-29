import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { CustomerLayout } from '@/components/layout/CustomerLayout'
import { DeliveryLayout } from '@/components/layout/DeliveryLayout'
import { StaffBottomBar } from '@/components/layout/StaffBottomBar'
import { useAuthStore } from '@/features/auth/store'
import { deliveryApi } from '@/features/delivery/api'
import { api } from '@/lib/api'

vi.mock('@/features/orders/useOrderLiveUpdates', () => ({ useOrderLiveUpdates: vi.fn() }))

const login = (...roles: string[]) =>
  useAuthStore.setState({ user: { fullName: 'Sample', phone: '9000000001', roles } as never })

function show(ui: React.ReactNode, at: string) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[at]}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  )
}
/** What the items say, with the number that waits in front of the name. */
const itemsOf = (testId: string) =>
  [...screen.getByTestId(testId).querySelectorAll('a, button')].map((item) => item.textContent)

beforeEach(() => {
  vi.spyOn(api, 'get').mockResolvedValue({ orders: 4, riders: 2, complaints: 1, help: 0 })
})
afterEach(() => {
  vi.restoreAllMocks()
  useAuthStore.setState({ user: null })
})

it('gives the owner the day, orders, counter, prices and the menu', async () => {
  login('OWNER')
  const onOpenMenu = vi.fn()
  show(<StaffBottomBar menuOpen={false} onOpenMenu={onOpenMenu} />, '/staff/orders')
  await screen.findByText('4')
  expect(itemsOf('staff-mobile-nav')).toEqual(['Today', '4Orders', 'Sell', 'Prices', 'Menu'])
  expect(screen.getByRole('link', { name: /Orders/ })).toHaveAttribute('aria-current', 'page')
  expect(screen.getByTestId('menu-dot')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Menu' }))
  expect(onOpenMenu).toHaveBeenCalled()
})

it('gives staff riders and stock instead of the pages of the owner', async () => {
  login('STAFF')
  show(<StaffBottomBar menuOpen={false} onOpenMenu={vi.fn()} />, '/staff/sale')
  await screen.findByText('4')
  expect(itemsOf('staff-mobile-nav')).toEqual(['4Orders', '2Riders', 'Sell', 'Stock', 'Menu'])
})

it('shows a rider how many deliveries wait, on every page', async () => {
  login('DELIVERY')
  const stop = (orderId: number, deliveryStatus: string) => ({ orderId, deliveryStatus }) as never
  vi.spyOn(deliveryApi, 'listMyOrders').mockResolvedValue([
    stop(1, 'ASSIGNED'),
    stop(2, 'OUT_FOR_DELIVERY'),
    stop(3, 'DELIVERED'),
  ])
  show(<DeliveryLayout />, '/delivery/day')
  await screen.findByText('2')
  expect(itemsOf('rider-mobile-nav')).toEqual(['2Deliveries', 'My day', 'Profile'])
})

it('offers "Buy again" to a customer, and not to a guest', () => {
  show(<CustomerLayout />, '/shop')
  expect(screen.queryByRole('link', { name: 'Buy again' })).toBeNull()
})

it('marks "Buy again" and not "Shop" when it is open', () => {
  login('CUSTOMER')
  show(<CustomerLayout />, '/shop')
  const bar = within(screen.getByTestId('customer-mobile-nav'))
  expect(bar.getByRole('link', { name: 'Shop' })).toHaveAttribute('aria-current', 'page')
  fireEvent.click(bar.getByRole('link', { name: 'Buy again' }))
  expect(bar.getByRole('link', { name: 'Buy again' })).toHaveAttribute('aria-current', 'page')
  expect(bar.getByRole('link', { name: 'Shop' })).not.toHaveAttribute('aria-current')
})
