import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import StoreSettingsPage from '@/features/settings/pages/StoreSettingsPage'
import { storeSettingsApi } from '@/features/settings/api'
import { DEFAULT_LOYALTY_SETTINGS } from '@/features/loyalty/api'
import { http, HttpResponse } from 'msw'
import { server } from '@/mocks/server'

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
}

function renderPage() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <MemoryRouter>
      <QueryClientProvider client={qc}>
        <StoreSettingsPage />
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

describe('StoreSettingsPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    server.use(http.get('*/loyalty/settings', () => HttpResponse.json(DEFAULT_LOYALTY_SETTINGS)))
    vi.spyOn(storeSettingsApi, 'get').mockResolvedValue({
      pincodes: ['411026', '411039'],
      minOrder: 150,
      deliveryFee: 30,
      freeDeliveryAbove: 300,
      cutoffTime: '18:00',
      storeOpen: true,
      onlinePaymentAvailable: false,
    })
  })

  it('displays nationwide delivery coverage status without requiring manual PIN management', async () => {
    renderPage()

    await waitFor(() =>
      expect(screen.getByText(/nationwide delivery coverage/i)).toBeInTheDocument(),
    )
    expect(screen.getByText(/all india/i)).toBeInTheDocument()
    expect(screen.queryByLabelText(/add 6-digit pin code/i)).not.toBeInTheDocument()
  })

  it('validates negative delivery fee and saves valid settings', async () => {
    const user = userEvent.setup()
    const updateSpy = vi.spyOn(storeSettingsApi, 'update').mockResolvedValue({
      pincodes: ['411026', '411039'],
      minOrder: 200,
      deliveryFee: 25,
      freeDeliveryAbove: 400,
      cutoffTime: '19:00',
      storeOpen: true,
      onlinePaymentAvailable: false,
    })
    renderPage()

    await waitFor(() =>
      expect(screen.getByText(/nationwide delivery coverage/i)).toBeInTheDocument(),
    )

    const feeInput = screen.getByLabelText(/delivery fee/i)
    await user.clear(feeInput)
    await user.type(feeInput, '-10')
    await user.click(screen.getByRole('button', { name: /save settings/i }))
    expect(screen.getByRole('alert')).toHaveTextContent(/delivery fee must be/i)
    expect(updateSpy).not.toHaveBeenCalled()

    await user.clear(feeInput)
    await user.type(feeInput, '25')
    const minInput = screen.getByLabelText(/minimum order amount/i)
    await user.clear(minInput)
    await user.type(minInput, '200')
    await user.click(screen.getByRole('button', { name: /save settings/i }))

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith({
        pincodes: ['411026', '411039'],
        minOrder: 200,
        deliveryFee: 25,
        freeDeliveryAbove: 300,
        cutoffTime: '18:00',
        storeOpen: true,
      })
      expect(screen.getByRole('status')).toHaveTextContent(/store settings saved/i)
    })
  })
})
