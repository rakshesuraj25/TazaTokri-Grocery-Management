import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen } from '@testing-library/react'
import i18n from '@/i18n'
import { catalogApi } from '@/features/catalog/api'
import { catalogKeys } from '@/features/catalog/hooks'
import type { PublicVegetable } from '@/features/catalog/types'
import { handleUnauthorized } from '@/features/auth/sessionExpiry'
import { useAuthStore } from '@/features/auth/store'
import ChalkboardPriceBoardPage from '@/features/pricing/pages/ChalkboardPriceBoardPage'
import {
  PAGE_MS,
  READ_MS,
  buildBoardPages,
  fitPage,
  formatBoardPrice,
  priceAge,
  tvLayoutFor,
} from '@/features/pricing/priceBoard'

let nextId = 1
function veg(nameEn: string, category: string, extra: Partial<PublicVegetable> = {}) {
  return {
    id: nextId++,
    nameEn,
    category,
    baseUnit: 'KG',
    pricePerUnit: '40.00',
    inStock: true,
    options: [],
    ...extra,
  } as PublicVegetable
}
const many = (count: number, category: string) =>
  Array.from({ length: count }, (_, i) => veg(`${category} ${i + 1}`, category))

describe('buildBoardPages', () => {
  it('gives each category its own page and shares long ones evenly', () => {
    const pages = buildBoardPages([...many(8, 'Leafy Greens'), ...many(20, 'Roots & Tubers')], 18)
    expect(pages.map((p) => [p.category, p.part, p.parts, p.items.length])).toEqual([
      ['Leafy Greens', 1, 1, 8],
      ['Roots & Tubers', 1, 2, 10],
      ['Roots & Tubers', 2, 2, 10],
    ])
  })

  it('shows every vegetable with a price exactly once, sold-out ones at the end of their group', () => {
    const leafy = many(19, 'Leafy Greens')
    const roots = many(3, 'Roots & Tubers')
    const soldOut = veg('Sold out', 'Leafy Greens', { inStock: false })
    const pages = buildBoardPages(
      [soldOut, ...leafy, ...roots, veg('No price', 'Other', { pricePerUnit: null })],
      18,
    )
    expect(pages.flatMap((p) => p.items.map((v) => v.id))).toEqual(
      [...leafy, soldOut, ...roots].map((v) => v.id),
    )
  })
})

it.each([
  ['40.00', '₹40'],
  ['12.50', '₹12.50'],
  ['100.00', '₹100'],
])('formatBoardPrice %s', (value, expected) => {
  expect(formatBoardPrice(value)).toBe(expected)
})

describe('priceAge', () => {
  const at = (iso: string) => new Date(`${iso}+05:30`).getTime()
  it.each([
    ['just refreshed', '2026-12-19T10:00:00', '2026-12-19T10:04:00', 'fresh'],
    ['offline for a while', '2026-12-19T10:00:00', '2026-12-19T10:06:00', 'old'],
    ['yesterday, even minutes ago', '2026-12-18T23:59:00', '2026-12-19T00:01:00', 'expired'],
  ])('%s', (_name, updated, now, expected) => {
    expect(priceAge(at(updated), at(now))).toBe(expected)
  })
})

describe('tvLayoutFor', () => {
  it.each([
    ['Full HD TV', 1920, 1080, 18],
    ['TV browser at half scale', 960, 540, 18],
    ['vertical TV', 1080, 1920, 20],
  ])('%s', (_name, w, h, perPage) => {
    const layout = tvLayoutFor(w, h)!
    expect(layout.columns * layout.rows).toBe(perPage)
  })
  it.each([
    ['phone', 375, 812],
    ['phone on its side', 844, 390],
  ])('%s scrolls instead', (_name, w, h) => {
    expect(tvLayoutFor(w, h)).toBeNull()
  })
})

describe('fitPage', () => {
  const tv = tvLayoutFor(1920, 1080)!
  const tablet = tvLayoutFor(768, 1024)!

  it('keeps a full page as it is', () => {
    expect(fitPage(tv, 18)).toEqual({ ...tv, photo: 1 })
    expect(fitPage(tablet, 20)).toEqual({ ...tablet, photo: 1 })
  })

  it('makes few vegetables bigger, and always has a place for each', () => {
    const eight = fitPage(tv, 8)
    expect([eight.columns, eight.rows]).toEqual([2, 4])
    expect(eight.unit).toBeCloseTo(tv.unit * 1.5)
    for (const layout of [tv, tablet]) {
      for (let count = 1; count <= layout.columns * layout.rows; count++) {
        const fit = fitPage(layout, count)
        expect(fit.columns * fit.rows).toBeGreaterThanOrEqual(count)
        expect(fit.unit).toBeGreaterThanOrEqual(layout.unit)
        // The photo stays inside its tile.
        expect(fit.unit * fit.photo).toBeLessThanOrEqual(
          (layout.unit * layout.rows) / fit.rows + 1e-9,
        )
      }
    }
  })
})

describe('price board screen', () => {
  const catalog = [veg('Spinach', 'Leafy Greens'), veg('Beetroot', 'Roots & Tubers')]

  beforeEach(async () => {
    localStorage.clear()
    await i18n.changeLanguage('en')
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-19T10:00:00+05:30'))
    // The test browser has no sizes: every page of the board is 600 high here, and scrolling is immediate.
    vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return [...(this.parentElement?.children ?? [])].indexOf(this) * 600
    })
    Element.prototype.scrollTo = function (this: Element, x: ScrollToOptions | number, y?: number) {
      this.scrollTop = (typeof x === 'object' ? x.top : y) ?? 0
      fireEvent.scroll(this)
    } as Element['scrollTo']
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    Reflect.deleteProperty(Element.prototype, 'scrollTo')
  })

  const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
  const open = async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <ChalkboardPriceBoardPage />
      </QueryClientProvider>,
    )
    await pass(10)
  }

  /** The heading above the vegetables that are on the screen now. */
  const onScreen = () => screen.getByRole('heading', { level: 2 }).textContent

  it('goes on by itself and starts again', async () => {
    vi.spyOn(catalogApi, 'listPublicVegetables').mockResolvedValue(catalog)
    await open()
    expect(onScreen()).toBe('Leafy Greens')
    await pass(PAGE_MS)
    expect(onScreen()).toBe('Roots & Tubers')
    await pass(PAGE_MS)
    expect(onScreen()).toBe('Leafy Greens')
  })

  it('scrolls by hand, and then waits longer before it goes on', async () => {
    vi.spyOn(catalogApi, 'listPublicVegetables').mockResolvedValue([
      ...catalog,
      veg('Okra', 'Everyday Vegetables'),
    ])
    await open()
    const board = screen.getByRole('region', { name: "Today's Fresh Rates" })
    expect(board).toHaveTextContent(/Spinach.*Beetroot.*Okra/)
    fireEvent.wheel(board)
    board.scrollTop = 580
    fireEvent.scroll(board)
    expect(onScreen()).toBe('Roots & Tubers')
    await pass(READ_MS - 1000)
    expect(onScreen()).toBe('Roots & Tubers')
    await pass(1000)
    expect(onScreen()).toBe('Everyday Vegetables')
    await pass(PAGE_MS)
    expect(onScreen()).toBe('Leafy Greens')
  })

  it('can be moved with the keys', async () => {
    vi.spyOn(catalogApi, 'listPublicVegetables').mockResolvedValue(catalog)
    await open()
    const press = (key: string) => fireEvent.keyDown(document.body, { key })
    press('ArrowUp')
    expect(onScreen()).toBe('Leafy Greens')
    press('ArrowDown')
    expect(onScreen()).toBe('Roots & Tubers')
    press('ArrowDown')
    expect(onScreen()).toBe('Roots & Tubers')
    press('Home')
    expect(onScreen()).toBe('Leafy Greens')
  })

  it('can be stopped, moved on by hand and sent to one kind of vegetable', async () => {
    vi.spyOn(catalogApi, 'listPublicVegetables').mockResolvedValue(catalog)
    await open()
    fireEvent.click(screen.getByRole('button', { name: 'Stop here' }))
    await pass(3 * READ_MS)
    expect(onScreen()).toBe('Leafy Greens')
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }))
    expect(onScreen()).toBe('Roots & Tubers')
    fireEvent.click(screen.getByRole('button', { name: 'Leafy Greens' }))
    expect(onScreen()).toBe('Leafy Greens')
  })

  it('has a list of everything with a search box, and remembers that choice', async () => {
    vi.spyOn(catalogApi, 'listPublicVegetables').mockResolvedValue([
      ...catalog,
      veg('Pumpkin', 'Everyday Vegetables', { inStock: false }),
    ])
    await open()
    fireEvent.click(screen.getByRole('button', { name: 'See all and search' }))
    expect(screen.getByText('Spinach')).toBeInTheDocument()
    expect(screen.getByText('Beetroot')).toBeInTheDocument()
    expect(screen.getByText('Sold out')).toBeInTheDocument()
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'beet' } })
    expect(screen.queryByText('Spinach')).toBeNull()
    expect(screen.getByText('Beetroot')).toBeInTheDocument()
    expect(localStorage.getItem('tazatokri.board.view')).toBe('list')
  })

  it('keeps prices when the internet drops, says how old they are, and recovers', async () => {
    const load = vi.spyOn(catalogApi, 'listPublicVegetables').mockResolvedValue([catalog[0]])
    await open()
    load.mockRejectedValue(new Error('offline'))
    await pass(2 * 60_000)
    expect(screen.getByText('Spinach')).toBeInTheDocument()
    expect(screen.queryByText(/Prices as of/)).not.toBeInTheDocument()
    await pass(5 * 60_000)
    expect(screen.getByText('Spinach')).toBeInTheDocument()
    expect(screen.getByText('Prices as of 10:00 AM')).toBeInTheDocument()

    load.mockResolvedValue([{ ...catalog[0], pricePerUnit: '45.00' }])
    await pass(90_000)
    expect(screen.getByText('₹45')).toBeInTheDocument()
    expect(screen.queryByText(/Prices as of/)).not.toBeInTheDocument()
  })

  it("never shows yesterday's prices", async () => {
    vi.setSystemTime(new Date('2026-12-19T23:58:00+05:30'))
    const load = vi.spyOn(catalogApi, 'listPublicVegetables').mockResolvedValue([catalog[0]])
    await open()
    load.mockRejectedValue(new Error('offline'))
    await pass(3 * 60_000)
    expect(screen.queryByText('Spinach')).not.toBeInTheDocument()
    expect(screen.getByText("Please ask us for today's rates")).toBeInTheDocument()
  })

  it('has a clear message when it never loaded or everything is sold out', async () => {
    const load = vi.spyOn(catalogApi, 'listPublicVegetables').mockRejectedValue(new Error('x'))
    await open()
    expect(screen.getByText("Please ask us for today's rates")).toBeInTheDocument()
    load.mockResolvedValue([{ ...catalog[0], inStock: false }])
    await pass(61_000)
    expect(screen.getByText('All vegetables are sold out right now')).toBeInTheDocument()
  })
})

describe('expired login', () => {
  const setup = () => {
    localStorage.setItem('token', 'old')
    useAuthStore.setState({ user: { roles: ['OWNER'] } as never, activeRole: 'OWNER' })
    const client = new QueryClient()
    const boardKey = [...catalogKeys.publicList(), 'display-board']
    client.setQueryData(boardKey, ['prices'])
    client.setQueryData(['orders', 'private'], ['secret'])
    return { client, boardKey, goTo: vi.fn() }
  }

  it('leaves the price board open but still ends the old session', () => {
    const { client, boardKey, goTo } = setup()
    handleUnauthorized(client, '/display/prices', goTo)
    expect(goTo).not.toHaveBeenCalled()
    expect(localStorage.getItem('token')).toBeNull()
    expect(useAuthStore.getState().user).toBeNull()
    expect(client.getQueryData(['orders', 'private'])).toBeUndefined()
    expect(client.getQueryData(boardKey)).toEqual(['prices'])
  })

  it('still sends staff pages to login', () => {
    const { client, goTo } = setup()
    handleUnauthorized(client, '/staff/orders', goTo)
    expect(goTo).toHaveBeenCalledWith('/login?expired=1&next=%2Fstaff%2Forders')
    expect(client.getQueryCache().getAll()).toHaveLength(0)
  })
})
