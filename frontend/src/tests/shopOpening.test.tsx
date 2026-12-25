import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { delay, http, HttpResponse } from 'msw'
import { server } from '@/mocks/server'
import ShopPage from '@/features/catalog/pages/ShopPage'

const TOMATO = {
  id: 1,
  nameEn: 'Tomato',
  nameMr: 'टोमॅटो',
  nameHi: 'टमाटर',
  imageUrl: null,
  category: 'Everyday Vegetables',
  baseUnit: 'KG',
  pricePerUnit: '40.00',
  inStock: true,
  availableStock: '25.000',
  options: [
    { unitId: 10, label: '1 kg', quantityInBaseUnit: '1.000', price: '40.00', defaultOption: true },
  ],
}

const openShop = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter>
        <ShopPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )

describe('Opening the shop', () => {
  beforeEach(() => {
    server.use(
      http.get('*/api/public/vegetables', () => HttpResponse.json([TOMATO])),
      http.get('*/api/public/combos', () => HttpResponse.json([])),
    )
  })

  it('shows the vegetables and keeps them when the trending list fails', async () => {
    let asked = 0
    server.use(
      http.get('*/api/public/vegetables/trending', () => {
        asked += 1
        return new HttpResponse(null, { status: 500 })
      }),
    )
    openShop()
    const tomato = (await screen.findAllByText('Tomato'))[0]!
    await delay(500)
    expect(tomato).toBeInTheDocument()
    expect(asked).toBeLessThan(5)
  })

  it('does not wait long for a slow part above the list', async () => {
    server.use(
      http.get('*/api/public/vegetables/trending', async () => {
        await delay('infinite')
        return HttpResponse.json([])
      }),
    )
    openShop()
    expect((await screen.findAllByText('Tomato', {}, { timeout: 3000 })).length).toBeGreaterThan(0)
  })
})
