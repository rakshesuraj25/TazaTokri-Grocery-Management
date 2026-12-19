import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import { server } from '@/mocks/server'
import { ReportProblemCard } from '@/features/complaints/components/ReportProblemCard'
import { complaintsApi } from '@/features/complaints/api'
import type { OrderItemResponse } from '@/features/orders/types'

const items: OrderItemResponse[] = [
  { vegetableId: 5, vegetableName: 'Tomato', quantity: '2.000', unitPrice: '40', estimatedLineTotal: '80', actualQuantity: '2.000', finalLineTotal: '80.00' },
  { vegetableId: 6, vegetableName: 'Onion', quantity: '1.000', unitPrice: '30', estimatedLineTotal: '30', actualQuantity: '1.000', finalLineTotal: '30.00' },
]

function renderCard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <ReportProblemCard orderId={77} items={items} />
    </QueryClientProvider>,
  )
}

describe('Report a problem with a delivered order', () => {
  it('requires items, a description and a photo, then sends the chosen vegetables', async () => {
    let reported = false
    server.use(
      http.get('*/api/customer/orders/77/complaint', () =>
        reported
          ? HttpResponse.json({ id: 1, orderId: 77, status: 'OPEN', items: [], requestedAmount: '80.00' })
          : new HttpResponse(null, { status: 204 }),
      ),
    )
    const submit = vi.spyOn(complaintsApi, 'submit').mockImplementation(async () => {
      reported = true
      return { id: 1, orderId: 77, status: 'OPEN' } as never
    })
    const user = userEvent.setup()
    renderCard()

    await user.click(await screen.findByRole('button', { name: /report a problem/i }))
    await user.click(screen.getByRole('button', { name: /send report/i }))
    expect(screen.getByRole('alert')).toHaveTextContent(/choose at least one item/i)

    await user.click(screen.getByRole('checkbox', { name: 'Tomato' }))
    await user.type(screen.getByLabelText(/what was wrong/i), 'Tomatoes were crushed')
    await user.click(screen.getByRole('button', { name: /send report/i }))
    expect(screen.getByRole('alert')).toHaveTextContent(/add a photo/i)

    await user.upload(screen.getByLabelText(/photo of the problem/i), new File(['x'], 'p.png', { type: 'image/png' }))
    await user.click(screen.getByRole('button', { name: /send report/i }))

    expect(await screen.findByText(/waiting for the shop/i)).toBeInTheDocument()
    expect(submit).toHaveBeenCalledWith(77, ['5'], 'Tomatoes were crushed', expect.any(File))
  })
})
