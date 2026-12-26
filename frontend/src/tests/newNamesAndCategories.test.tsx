import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import i18n from '@/i18n'
import { useAuthStore } from '@/features/auth/store'
import { catalogApi } from '@/features/catalog/api'
import { ShopFeaturedCategories } from '@/features/catalog/components/ShopFeaturedCategories'
import type { PublicVegetable, StaffCatalogItem } from '@/features/catalog/types'
import { isNotSoldYet, soldFirst } from '@/features/catalog/visibility'
import StockPage from '@/features/inventory/pages/StockPage'
import { buildWhatsAppRestockText } from '@/features/inventory/restockHelpers'

const inShop = (
  id: number,
  nameEn: string,
  pricePerUnit: string | null,
  stock: string,
): StaffCatalogItem => ({
  id,
  nameEn,
  category: 'Everyday Vegetables',
  baseUnit: 'KG',
  pricePerUnit,
  stock,
  available: true,
  options: [],
})

describe('A new name without price and stock is not sold yet', () => {
  const amla = inShop(1, 'Amla', null, '0.000')
  const okra = inShop(2, 'Okra', '60.00', '0.000')
  const pumpkin = inShop(3, 'Pumpkin', null, '12.000')
  const tomato = inShop(4, 'Tomato', '40.00', '24.000')
  const shop = [amla, okra, pumpkin, tomato]

  beforeEach(async () => {
    await i18n.changeLanguage('en')
    useAuthStore
      .getState()
      .setUser({ userId: 1, fullName: 'Owner', roles: ['OWNER'] }, 'test-token')
    vi.spyOn(catalogApi, 'listStaffCatalog').mockResolvedValue(shop)
  })
  afterEach(() => vi.restoreAllMocks())

  it('comes after everything the shop sells, and is not on the restock list', () => {
    expect(shop.filter(isNotSoldYet)).toEqual([amla])
    expect(soldFirst(shop)).toEqual([okra, pumpkin, tomato, amla])
    const text = buildWhatsAppRestockText(shop, 'today')
    expect(text).toContain('Okra: OUT OF STOCK')
    expect(text).not.toContain('Amla')
  })

  it('gives no "out of stock" warning on the stock page', async () => {
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <MemoryRouter>
          <StockPage />
        </MemoryRouter>
      </QueryClientProvider>,
    )
    const banner = await screen.findByTestId('restock-alert-banner')
    expect(within(banner).getByText(/Okra/)).toBeInTheDocument()
    expect(within(banner).queryByText(/Amla/)).not.toBeInTheDocument()

    const cards = screen.getAllByTestId('stat-card').map((card) => card.textContent)
    expect(cards).toEqual(
      expect.arrayContaining(['Total products41 not sold yet', 'In stock2', 'Out of stock1']),
    )
    fireEvent.click(screen.getAllByTestId('stat-card')[3])
    expect(screen.getAllByText('Okra').length).toBeGreaterThan(0)
    expect(screen.queryByText('Amla')).not.toBeInTheDocument()
  })
})

describe('Shop by category', () => {
  const veg = (id: number, nameEn: string, category: string, inStock = true): PublicVegetable => ({
    id,
    nameEn,
    category,
    baseUnit: 'KG',
    pricePerUnit: '40.00',
    inStock,
    options: [],
  })
  const vegetables = [
    veg(1, 'Spinach (Palak)', 'Leafy Greens'),
    veg(2, 'Mint (Pudina)', 'Leafy Greens'),
    veg(3, 'Fenugreek (Methi)', 'Leafy Greens', false),
    veg(4, 'Onion', 'Roots & Tubers'),
    veg(5, 'Potato', 'Roots & Tubers'),
  ]
  let tell: (onScreen: boolean) => void = () => {}
  const open = vi.fn()

  function show({ lessMovement = false } = {}) {
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(seen: (entries: { isIntersecting: boolean }[]) => void) {
          tell = (isIntersecting) => seen([{ isIntersecting }])
        }
        observe() {}
        disconnect() {}
      },
    )
    vi.stubGlobal('matchMedia', () => ({ matches: lessMovement }))
    const { container } = render(
      <ShopFeaturedCategories
        categories={['Leafy Greens', 'Roots & Tubers']}
        vegetables={vegetables}
        onSelectCategory={open}
      />,
    )
    tell(true)
    return {
      photosArrive: () => container.querySelectorAll('img').forEach((img) => fireEvent.load(img)),
    }
  }
  const second = () => act(() => vi.advanceTimersByTime(1000))
  const onShow = () => screen.getAllByTestId('category-photo').map((photo) => photo.textContent)

  beforeEach(async () => {
    await i18n.changeLanguage('en')
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('passes everything in stock, one tile after the other, and starts again', () => {
    const { photosArrive } = show()
    const seen = [onShow()]
    for (let i = 0; i < 4; i++) {
      photosArrive()
      second()
      seen.push(onShow())
    }
    expect(seen).toEqual([
      ['Spinach', 'Onion'],
      ['Mint', 'Onion'],
      ['Mint', 'Potato'],
      ['Spinach', 'Potato'],
      ['Spinach', 'Onion'],
    ])
    expect(screen.getByRole('button', { name: /^Leafy Greens ?3 items$/ })).toBeInTheDocument()
  })

  it('keeps the photo until the next one has arrived', () => {
    const { photosArrive } = show()
    second()
    second()
    expect(onShow()).toEqual(['Spinach', 'Onion'])
    photosArrive()
    second()
    expect(onShow()).toEqual(['Mint', 'Onion'])
  })

  it('stands still off the screen, and a press opens the category', () => {
    const { photosArrive } = show()
    photosArrive()
    tell(false)
    second()
    expect(onShow()).toEqual(['Spinach', 'Onion'])
    fireEvent.click(screen.getByRole('button', { name: /Roots & Tubers/ }))
    expect(open).toHaveBeenCalledWith('Roots & Tubers')
  })

  it('shows one photo to people who asked for less movement', () => {
    const { photosArrive } = show({ lessMovement: true })
    photosArrive()
    second()
    second()
    expect(onShow()).toEqual(['Spinach', 'Onion'])
  })
})
