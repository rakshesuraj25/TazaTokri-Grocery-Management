import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import i18n from '@/i18n'
import { catalogApi } from '@/features/catalog/api'
import type { PublicVegetable } from '@/features/catalog/types'
import { TrendingSection } from '@/features/catalog/components/TrendingSection'
import { TvPricePages } from '@/features/pricing/components/TvPricePages'

const veg = (id: number, nameEn: string, nameMr: string, inStock = true): PublicVegetable => ({
  id, nameEn, nameMr, nameHi: null, imageUrl: null, category: 'Fruits', baseUnit: 'KG', pricePerUnit: '80.00',
  inStock, availableStock: inStock ? '10' : '0',
  options: [{ unitId: id * 10, label: '1kg', quantityInBaseUnit: '1', price: '80.00', defaultOption: true }],
})
const catalog = [veg(1, 'Onion', 'कांदा'), veg(2, 'Mango', 'आंबा'), veg(3, 'Methi', 'मेथी', false)]

function wrap(ui: ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('Trending this week (5.5)', () => {
  beforeEach(async () => {
    vi.restoreAllMocks()
    await i18n.changeLanguage('en')
  })

  it('shows trending vegetables that are in stock, in the order the server gave', async () => {
    vi.spyOn(catalogApi, 'trending').mockResolvedValue([2, 3, 1])
    wrap(<TrendingSection catalog={catalog} />)
    const section = await screen.findByTestId('shop-trending-section')
    expect(section).toHaveTextContent('Trending this week')
    const text = section.textContent ?? ''
    expect(text.indexOf('Mango')).toBeLessThan(text.indexOf('Onion'))
    expect(text).not.toContain('Methi') // out of stock
  })

  it('shows nothing when nothing is trending', async () => {
    const asked = vi.spyOn(catalogApi, 'trending').mockResolvedValue([])
    const { container } = wrap(<TrendingSection catalog={catalog} />)
    await vi.waitFor(() => expect(asked).toHaveBeenCalled())
    expect(container).toBeEmptyDOMElement()
  })

  it('uses Marathi on the shop page', async () => {
    await i18n.changeLanguage('mr')
    vi.spyOn(catalogApi, 'trending').mockResolvedValue([2])
    wrap(<TrendingSection catalog={catalog} />)
    expect(await screen.findByText('या आठवड्यात जास्त मागणी')).toBeInTheDocument()
  })

  it('tags trending items on the TV price board', () => {
    wrap(<TvPricePages items={catalog.slice(0, 2)} layout={{ columns: 2, rows: 2, unit: 1 }} trending={new Set([2])} />)
    expect(screen.getByText('Mango').parentElement).toHaveTextContent('Trending')
    expect(screen.getByText('Onion').parentElement).not.toHaveTextContent('Trending')
  })
})
