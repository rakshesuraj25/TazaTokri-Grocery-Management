import { beforeEach, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import StaffOrdersPage from '@/features/orders/pages/StaffOrdersPage'
import { addDaysIST, addMonths, fmtDate, todayIST } from '@/lib/dates'

const useStaffOrders = vi.hoisted(() => vi.fn())

vi.mock('@/features/orders/hooks', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/orders/hooks')>()),
  useStaffOrders,
  useConfirmOrder: () => ({ mutate: vi.fn() }),
}))
vi.mock('@/features/orders/useOrderLiveUpdates', () => ({ useOrderLiveUpdates: vi.fn() }))
vi.mock('@/features/catalog/hooks', () => ({ useStaffCatalog: () => ({ data: [] }) }))

beforeEach(() => {
  useStaffOrders.mockReturnValue({ data: [], isLoading: false, isPending: false, isError: false })
})

const ORDER = {
  id: 7,
  status: 'PLACED',
  deliveryDate: addDaysIST(todayIST(), 1),
  deliveryFrom: '08:00',
  deliveryTo: '11:00',
  deliveryAddress: 'Flat 1, Sample Lane',
  deliveryPincode: '411026',
  paymentMethod: 'ONLINE',
  paymentStatus: 'SUCCESS',
  estimatedTotal: '200',
  finalTotal: null,
  createdAt: '2026-01-05T23:15:00',
  items: [],
}

function show() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <StaffOrdersPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

it('opens with everything that still needs work, also an order for tomorrow', () => {
  useStaffOrders.mockImplementation(({ open }: { open?: boolean }) => ({
    data: open ? [ORDER] : [],
  }))
  show()
  expect(screen.getByRole('button', { name: /^To do/ })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByText('#7')).toBeInTheDocument()
  expect(screen.getByTestId('round-badge')).toHaveTextContent('Tomorrow, 8 AM to 11 AM')
  fireEvent.click(screen.getByRole('button', { name: /^Today/ }))
  expect(screen.queryByText('#7')).toBeNull()
})

it('always asks for the date shown, with one tap for today and tomorrow', () => {
  show()
  const today = todayIST()
  const tomorrow = addDaysIST(today, 1)
  const other = `${addMonths(today.slice(0, 7), -1)}-05`
  const day = (name: RegExp) => screen.getByRole('button', { name })
  /** The box, the chip and the question to the server must agree. */
  const expectDay = (date: string, chip: RegExp) => {
    expect(screen.getByRole('button', { name: `Another day: ${fmtDate(date)}` })).toBeVisible()
    expect(day(chip)).toHaveAttribute('aria-pressed', 'true')
    expect(useStaffOrders.mock.calls.slice(-2)).toEqual([[{ open: true }], [{ date }]])
  }

  fireEvent.click(day(/^Today/))
  expectDay(today, /^Today/)
  fireEvent.click(day(/^Tomorrow/))
  expectDay(tomorrow, /^Tomorrow/)
  fireEvent.click(day(/^Today/))
  fireEvent.click(day(/^Another day/))
  fireEvent.click(day(/^Month before/))
  fireEvent.click(day(new RegExp(`^${fmtDate(other)}$`)))
  expectDay(other, new RegExp(`^${fmtDate(other)}`))

  fireEvent.click(day(/^Another day/))
  fireEvent.click(day(/^Clear/))
  expect(day(/^To do/)).toHaveAttribute('aria-pressed', 'true')
})
