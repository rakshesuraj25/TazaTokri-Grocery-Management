import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '@/mocks/server'
import { ApproveWithoutCode } from '@/features/delivery/components/ApproveWithoutCode'
import { DeliveryCodeCard } from '@/features/orders/components/DeliveryCodeCard'

function renderCard() {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <DeliveryCodeCard orderId={77} />
    </QueryClientProvider>,
  )
}

const code = (otp: string) => ({
  orderId: 77,
  otp,
  expiresAt: '2026-12-17T18:30:00',
  maxAttempts: 5,
})

describe('Customer delivery code card', () => {
  it('shows the code by itself, and another one only when the customer asks', async () => {
    const asked: string[] = []
    server.use(
      http.post('*/api/customer/orders/77/delivery-otp', ({ request }) => {
        const fresh = new URL(request.url).searchParams.get('fresh')
        asked.push(fresh ?? 'same')
        return HttpResponse.json(code(fresh ? '730155' : '482913'))
      }),
    )
    renderCard()
    expect(await screen.findByText('482913')).toBeInTheDocument()
    expect(asked).toEqual(['same'])

    await userEvent.click(screen.getByRole('button', { name: /get a new code/i }))
    expect(await screen.findByText('730155')).toBeInTheDocument()
    expect(asked).toEqual(['same', 'true'])
  })

  it('shows the server message when a code is not available yet, and can try again', async () => {
    let ready = false
    server.use(
      http.post('*/api/customer/orders/77/delivery-otp', () =>
        ready
          ? HttpResponse.json(code('482913'))
          : HttpResponse.json(
              { message: 'A delivery code is available once your order is out for delivery' },
              { status: 409 },
            ),
      ),
    )
    renderCard()
    expect(await screen.findByRole('alert')).toHaveTextContent(/when the order is on the way/i)
    ready = true
    await userEvent.click(screen.getByRole('button', { name: /show delivery code/i }))
    expect(await screen.findByText('482913')).toBeInTheDocument()
  })

  it('says so when the code is checked already', async () => {
    server.use(
      http.post('*/api/customer/orders/77/delivery-otp', () =>
        HttpResponse.json(
          { message: 'Delivery is already verified for order #77' },
          { status: 400 },
        ),
      ),
    )
    renderCard()
    expect(await screen.findByText(/the code is checked/i)).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})

describe('Approve without code', () => {
  it('sends a ready reason, and asks for enough words for another one', async () => {
    const reasons: string[] = []
    server.use(
      http.post('*/api/delivery/orders/77/otp/manual-override', async ({ request }) => {
        reasons.push(((await request.json()) as { reason: string }).reason)
        return HttpResponse.json({ orderId: 77, verified: true, message: 'ok' })
      }),
    )
    const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <ApproveWithoutCode orderId={77} />
      </QueryClientProvider>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Approve without code' }))
    const approve = screen.getByRole('button', { name: /^approve/i })
    expect(approve).toBeDisabled()

    await userEvent.click(screen.getByRole('radio', { name: 'Another reason' }))
    await userEvent.type(screen.getByRole('textbox'), 'short')
    expect(approve).toBeDisabled()

    await userEvent.click(screen.getByRole('radio', { name: 'Customer has no phone at hand' }))
    await userEvent.click(approve)
    expect(await screen.findByText(/the rider can now mark it delivered/i)).toBeInTheDocument()
    expect(reasons).toEqual(['Customer has no phone at hand'])
  })
})
