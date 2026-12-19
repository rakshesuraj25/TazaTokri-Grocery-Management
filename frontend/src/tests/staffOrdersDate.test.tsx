import { beforeEach, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import StaffOrdersPage from '@/features/orders/pages/StaffOrdersPage'
import { todayIST } from '@/lib/dates'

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

it('always asks for the date shown in the date box, and "Today" returns to today', () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <StaffOrdersPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  const today = todayIST()
  const dateBox = screen.getByLabelText(/delivery date/i)
  const todayButton = () => screen.queryByRole('button', { name: 'Today' })

  expect(dateBox).toHaveValue(today)
  expect(todayButton()).not.toBeInTheDocument()

  fireEvent.change(dateBox, { target: { value: '2026-01-05' } })
  expect(useStaffOrders).toHaveBeenLastCalledWith({ date: '2026-01-05' })

  fireEvent.click(todayButton()!)
  expect(dateBox).toHaveValue(today)
  expect(useStaffOrders).toHaveBeenLastCalledWith({ date: today })
  expect(todayButton()).not.toBeInTheDocument()

  fireEvent.change(dateBox, { target: { value: '2026-01-05' } })
  fireEvent.change(dateBox, { target: { value: '' } })
  expect(dateBox).toHaveValue(today)
  expect(useStaffOrders).toHaveBeenLastCalledWith({ date: today })
})
