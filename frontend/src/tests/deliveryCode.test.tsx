import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '@/mocks/server'
import { DeliveryCodeCard } from '@/features/orders/components/DeliveryCodeCard'

function renderCard() {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <DeliveryCodeCard orderId={77} />
    </QueryClientProvider>,
  )
}

describe('Customer delivery code card', () => {
  it('reveals the code issued for the order only after the customer asks for it', async () => {
    let calls = 0
    server.use(
      http.post('*/api/customer/orders/77/delivery-otp', () => {
        calls += 1
        return HttpResponse.json({
          orderId: 77,
          otp: '482913',
          expiresAt: '2026-12-17T18:30:00',
          maxAttempts: 5,
        })
      }),
    )
    renderCard()
    expect(screen.queryByText('482913')).not.toBeInTheDocument()
    expect(calls).toBe(0)

    await userEvent.click(screen.getByRole('button', { name: /show delivery code/i }))

    expect(await screen.findByText('482913')).toBeInTheDocument()
    expect(calls).toBe(1)
    expect(screen.getByRole('button', { name: /get a new code/i })).toBeInTheDocument()
  })

  it('shows the server message when a code is not available yet', async () => {
    server.use(
      http.post('*/api/customer/orders/77/delivery-otp', () =>
        HttpResponse.json(
          { message: 'A delivery code is available once your order is out for delivery' },
          { status: 409 },
        ),
      ),
    )
    renderCard()
    await userEvent.click(screen.getByRole('button', { name: /show delivery code/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/when the order is on the way/i)
  })
})
