import { beforeEach, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import StaffOrdersPage from '@/features/orders/pages/StaffOrdersPage'
import { addDaysIST, todayIST } from '@/lib/dates'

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

it('always asks for the date shown, with one tap for today and tomorrow', () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <StaffOrdersPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  const today = todayIST()
  const tomorrow = addDaysIST(today, 1)
  const dateBox = screen.getByLabelText('Another day')
  const day = (name: RegExp) => screen.getByRole('button', { name })
  /** The box, the chip and the question to the server must agree. */
  const expectDay = (date: string, chip: RegExp) => {
    expect(dateBox).toHaveValue(date)
    expect(day(chip)).toHaveAttribute('aria-pressed', 'true')
    // Tomorrow's orders are always asked for too, for the number on its chip.
    expect(useStaffOrders.mock.calls.slice(-2)).toEqual([[{ date }], [{ date: tomorrow }]])
  }

  expectDay(today, /^Today/)

  fireEvent.click(day(/^Tomorrow/))
  expectDay(tomorrow, /^Tomorrow/)

  fireEvent.change(dateBox, { target: { value: '2026-01-05' } })
  expectDay('2026-01-05', /5 Jan/)

  fireEvent.click(day(/^Today/))
  expectDay(today, /^Today/)

  fireEvent.change(dateBox, { target: { value: '2026-01-05' } })
  fireEvent.change(dateBox, { target: { value: '' } })
  expectDay(today, /^Today/)
})
