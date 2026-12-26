import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { catalogApi } from '@/features/catalog/api'
import { PassingVegetables } from '@/features/catalog/components/PassingVegetables'
import { catalogKeys } from '@/features/catalog/hooks'
import type { PublicVegetable } from '@/features/catalog/types'
import i18n from '@/i18n'

/** The four photos on the green panel next to the login form. */
describe('Everything that can be bought today passes by on the login page', () => {
  const veg = (id: number, nameEn: string, inStock = true): PublicVegetable => ({
    id,
    nameEn,
    category: 'Everyday Vegetables',
    baseUnit: 'KG',
    pricePerUnit: '40.00',
    inStock,
    options: [],
  })
  const today = [
    veg(1, 'Brinjal'),
    veg(2, 'Cabbage', false),
    veg(3, 'Okra (Bhendi)'),
    veg(4, 'Garlic'),
    veg(5, 'Tomato'),
    veg(6, 'Spinach (Palak)'),
  ]
  const askServer = vi.spyOn(catalogApi, 'listPublicVegetables')

  function show({ list = today, wide = true, lessMovement = false } = {}) {
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(seen: (entries: { isIntersecting: boolean }[]) => void) {
          seen([{ isIntersecting: true }])
        }
        observe() {}
        disconnect() {}
      },
    )
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('min-width') ? wide : lessMovement,
      addEventListener() {},
      removeEventListener() {},
    }))
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } })
    if (list.length > 0) client.setQueryData(catalogKeys.publicList(), list)
    const { container } = render(
      <QueryClientProvider client={client}>
        <PassingVegetables />
      </QueryClientProvider>,
    )
    return {
      photosArrive: () => container.querySelectorAll('img').forEach((img) => fireEvent.load(img)),
    }
  }
  const step = () => act(() => vi.advanceTimersByTime(2000))
  const onShow = () => screen.getAllByTestId('passing-vegetable').map((photo) => photo.textContent)

  beforeEach(async () => {
    await i18n.changeLanguage('en')
    vi.useFakeTimers()
    askServer.mockReset().mockReturnValue(new Promise(() => {}))
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('passes everything in stock, one after the other, and starts again', () => {
    const { photosArrive } = show()
    const first = ['Tomato', 'Spinach', 'Okra', 'Brinjal']
    const seen = [onShow()]
    for (let i = 0; i < 5; i++) {
      photosArrive()
      step()
      seen.push(onShow())
    }
    expect(seen[0]).toEqual(first)
    expect(seen[1]).toEqual(['Spinach', 'Okra', 'Brinjal', 'Garlic'])
    expect(seen[2]).toEqual(['Okra', 'Brinjal', 'Garlic', 'Tomato'])
    expect(seen[5]).toEqual(first)
    expect(seen.flat()).not.toContain('Cabbage')
  })

  it('waits until the next photo has arrived', () => {
    const { photosArrive } = show()
    step()
    expect(onShow()[0]).toBe('Tomato')
    photosArrive()
    step()
    expect(onShow()[0]).toBe('Spinach')
  })

  it("shows four photos that stay while today's list is not here, or when little is in stock", () => {
    const { photosArrive } = show({ list: [] })
    photosArrive()
    step()
    expect(onShow()).toEqual(['Tomato', 'Spinach', 'Carrot', 'Okra'])
    expect(askServer).toHaveBeenCalledTimes(1)
  })

  it('stands still for people who asked for less movement', () => {
    const { photosArrive } = show({ lessMovement: true })
    photosArrive()
    step()
    expect(onShow()).toEqual(['Tomato', 'Spinach', 'Okra', 'Brinjal'])
  })

  it('does not ask for the list on a phone, where the panel is hidden', () => {
    show({ list: [], wide: false })
    expect(askServer).not.toHaveBeenCalled()
  })
})
