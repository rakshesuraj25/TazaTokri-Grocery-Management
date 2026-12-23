import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import i18n from '@/i18n'
import { catalogApi } from '@/features/catalog/api'
import type { PublicVegetable } from '@/features/catalog/types'
import { useCartStore } from '@/features/cart/store'
import { TogetherSuggestions } from '@/features/cart/components/TogetherSuggestions'
import { BoughtTogetherIdeas } from '@/features/combos/components/BoughtTogetherIdeas'
import { reportApi } from '@/features/report/api'

const veg = (id: number, nameEn: string, nameMr: string, price: string | null, inStock = true): PublicVegetable => ({
  id, nameEn, nameMr, nameHi: null, imageUrl: null, category: 'Vegetables', baseUnit: 'KG', pricePerUnit: price,
  inStock, availableStock: inStock ? '10' : '0',
  options: [
    { unitId: id * 10, label: '250g', quantityInBaseUnit: '0.25', price: price, defaultOption: false },
    { unitId: id * 10 + 1, label: '500g', quantityInBaseUnit: '0.5', price: price, defaultOption: true },
  ],
})

const catalog = [
  veg(1, 'Onion', 'कांदा', '20'),
  veg(2, 'Tomato', 'टोमॅटो', '15'),
  veg(3, 'Coriander', 'कोथिंबीर', '10'),
  veg(4, 'Methi', 'मेथी', '12', false),
]

function wrap(ui: ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  )
}

function putOnionInBasket() {
  useCartStore.getState().clearCart()
  useCartStore.getState().addItem({
    vegetableId: '1', unitId: '11', count: 1, nameEn: 'Onion', unitLabel: '500g', pricePerUnit: '20',
    quantityInBaseUnit: '0.5',
  })
}

describe('Often bought together (5.3)', () => {
  beforeEach(async () => {
    vi.restoreAllMocks()
    await i18n.changeLanguage('en')
    putOnionInBasket()
    vi.spyOn(catalogApi, 'listPublicVegetables').mockResolvedValue(catalog)
  })

  it('suggests items from the server with current catalog prices, and adds the usual pack in one tap', async () => {
    const asked = vi.spyOn(catalogApi, 'boughtTogether').mockResolvedValue([2, 4, 3])
    wrap(<TogetherSuggestions />)
    expect(await screen.findByText('Often bought together')).toBeInTheDocument()
    expect(asked).toHaveBeenCalledWith([1])
    expect(screen.getByText('Tomato')).toBeInTheDocument()
    expect(screen.queryByText('Methi')).not.toBeInTheDocument() // out of stock: never suggested

    fireEvent.click(screen.getByTestId('together-add-2'))
    const added = useCartStore.getState().items.find((i) => i.vegetableId === '2')
    expect(added).toMatchObject({ unitId: '21', unitLabel: '500g', count: 1, pricePerUnit: '15' })
  })

  it('shows nothing when there is no suggestion', async () => {
    const asked = vi.spyOn(catalogApi, 'boughtTogether').mockResolvedValue([])
    const { container } = wrap(<TogetherSuggestions />)
    await vi.waitFor(() => expect(asked).toHaveBeenCalled())
    expect(container).toBeEmptyDOMElement()
  })

  it('uses Marathi names in Marathi', async () => {
    await i18n.changeLanguage('mr')
    vi.spyOn(catalogApi, 'boughtTogether').mockResolvedValue([3])
    wrap(<TogetherSuggestions />)
    expect(await screen.findByText('सोबत नेहमी घेतले जाते')).toBeInTheDocument()
    expect(screen.getByText('कोथिंबीर')).toBeInTheDocument()
  })

  it('lists the top pairs for the owner as combo ideas', async () => {
    vi.spyOn(reportApi, 'getBoughtTogether').mockResolvedValue({
      windowDays: 90, basketsCounted: 140,
      pairs: [{
        firstId: 1, firstEn: 'Onion', firstMr: 'कांदा', firstHi: 'प्याज', firstUnit: 'KG',
        secondId: 2, secondEn: 'Tomato', secondMr: 'टोमॅटो', secondHi: 'टमाटर', secondUnit: 'KG', together: 37,
      }],
    })
    wrap(<BoughtTogetherIdeas />)
    expect(await screen.findByTestId('together-pair-1-2')).toHaveTextContent('Onion + Tomato')
    expect(screen.getByTestId('together-pair-1-2')).toHaveTextContent('37 times')
    expect(screen.getByTestId('together-ideas')).toHaveTextContent('From 140 delivered orders and counter bills in the last 90 days.')
  })

  it('tells the owner when there is not enough data yet', async () => {
    vi.spyOn(reportApi, 'getBoughtTogether').mockResolvedValue({ windowDays: 90, basketsCounted: 4, pairs: [] })
    wrap(<BoughtTogetherIdeas />)
    expect(await screen.findByTestId('together-ideas-empty')).toBeInTheDocument()
  })
})
