import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { useAuthStore } from '@/features/auth/store'
import { RecentSalesTab } from '@/features/sales/components/RecentSalesTab'
import type { SaleResponse } from '@/features/sales/types'
import i18n from '@/i18n'
import { server } from '@/mocks/server'

const bill = (id: number, extra: Partial<SaleResponse> = {}): SaleResponse => ({
  id,
  createdAt: '2026-12-21T10:00:00',
  paymentMethod: 'CASH',
  totalAmount: '200.00',
  soldBy: 7,
  items: [{ vegetableId: 1, vegetableName: 'Tomato', quantity: '5', unitPrice: '40', lineTotal: '200' }],
  status: 'COMPLETED',
  ...extra,
})

function renderTab(role: 'OWNER' | 'STAFF') {
  useAuthStore.getState().setUser({ userId: 1, roles: [role], expiresInMinutes: 720 }, 't')
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  return render(<RecentSalesTab onSelectSale={() => {}} />, { wrapper })
}

describe('Cancel bill in Today’s sales', () => {
  let sent: { id: string; reason: string }[]
  let list: SaleResponse[]

  beforeEach(async () => {
    await i18n.changeLanguage('en')
    sent = []
    list = [
      bill(1),
      bill(2, { status: 'CANCELLED', cancelledAt: '2026-12-21T11:00:00', cancelReason: 'typed 5 kg' }),
    ]
    server.use(
      http.get('*/api/sales', () => HttpResponse.json(list)),
      http.post('*/api/sales/:id/cancel', async ({ params, request }) => {
        const { reason } = (await request.json()) as { reason: string }
        sent.push({ id: String(params.id), reason })
        list = [bill(1, { status: 'CANCELLED', cancelReason: reason }), list[1]!]
        return HttpResponse.json(list[0])
      }),
    )
  })

  it('shows cancelled bills crossed out with the reason, to everyone', async () => {
    renderTab('STAFF')
    const cancelled = await screen.findByTestId('sale-2')
    expect(within(cancelled).getByText('Cancelled')).toBeInTheDocument()
    expect(within(cancelled).getByText(/typed 5 kg/)).toBeInTheDocument()
  })

  it('staff cannot cancel a bill', async () => {
    renderTab('STAFF')
    await screen.findByTestId('sale-1')
    expect(screen.queryByRole('button', { name: /Cancel bill/ })).not.toBeInTheDocument()
  })

  it('the owner cancels only after giving a reason', async () => {
    renderTab('OWNER')
    await screen.findByTestId('sale-1')
    expect(screen.getAllByRole('button', { name: /Cancel bill/ })).toHaveLength(1)

    fireEvent.click(screen.getByRole('button', { name: 'Cancel bill #1' }))
    const confirm = await screen.findByTestId('confirm-cancel-sale')
    expect(confirm).toBeDisabled()

    fireEvent.change(screen.getByLabelText(/Why\?/), { target: { value: 'wrong weight' } })
    fireEvent.click(confirm)

    await waitFor(() => expect(sent).toEqual([{ id: '1', reason: 'wrong weight' }]))
    await waitFor(() =>
      expect(within(screen.getByTestId('sale-1')).getByText('Cancelled')).toBeInTheDocument(),
    )
  })
})
