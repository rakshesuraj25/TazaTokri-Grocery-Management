import { act, fireEvent, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { assistantApi } from '@/features/assistant/api'
import { TalkingVegetableHost } from '@/features/assistant/components/TalkingVegetableHost'
import { OPEN_ASSISTANT } from '@/features/assistant/hooks'
import { hello, ownerTopics, staffTopics } from '@/features/assistant/topics'
import { useAuthStore } from '@/features/auth/store'
import type { StaffCatalogItem } from '@/features/catalog/types'
import {
  dailyPricesApi,
  type DailyPriceLine,
  type DailyPrices,
} from '@/features/pricing/dailyPrices'
import { useTyped } from '@/hooks/useTyped'
import i18n from '@/i18n'

const line = (id: number, nameEn: string, over: Partial<DailyPriceLine>): DailyPriceLine => ({
  vegetableId: id,
  nameEn,
  nameMr: null,
  nameHi: null,
  unit: 'KG',
  basis: 'PURCHASE',
  cost: 40,
  cityPerKg: null,
  allMarketsPerKg: null,
  marketDate: null,
  currentPrice: 50,
  suggested: 50,
  changePercent: 0,
  bigChange: false,
  reason: 'STEADY',
  facts: ['STEADY'],
  stock: 10,
  soldWeek: 0,
  byAi: false,
  ...over,
})
const item = (id: number, nameEn: string, over: Partial<StaffCatalogItem>): StaffCatalogItem => ({
  id,
  nameEn,
  category: 'Vegetables',
  baseUnit: 'KG',
  pricePerUnit: '30.00',
  stock: '40',
  available: true,
  options: [],
  ...over,
})

describe('What a vegetable has to say', () => {
  it('tells the owner first what costs money, each vegetable once and never more than three', () => {
    const lines = [
      line(1, 'Tomato', { facts: ['SLOW'], reason: 'SLOW' }),
      line(2, 'Onion (Kanda)', {
        facts: ['BELOW_COST', 'MARKET_UP'],
        currentPrice: 35,
        suggested: 48,
      }),
      line(3, 'Broccoli', { facts: ['NO_PRICE'], currentPrice: null }),
      line(4, 'Potato (Batata)', { facts: ['MARKET_UP'], suggested: 56 }),
      line(5, 'Cabbage', { facts: ['SELLING_FAST'] }),
    ]
    const topics = ownerTopics(lines, 0)
    expect(topics.map((topic) => [topic.kind, topic.vegetable?.id])).toEqual([
      ['BELOW_COST', 2],
      ['NO_PRICE', 3],
      ['MARKET_UP', 4],
    ])
    expect(topics[0]).toMatchObject({ friend: 'onion', price: 35, cost: 40, suggested: 48 })
  })

  it('says nothing that is not true any more', () => {
    const lines = [
      line(1, 'Tomato', { facts: ['BELOW_COST'], currentPrice: 60 }),
      line(2, 'Onion (Kanda)', { facts: ['MARKET_UP'], currentPrice: 50, suggested: 45 }),
      line(3, 'Broccoli', { facts: ['NO_PRICE'], currentPrice: null, stock: 0 }),
      line(4, 'A Name Without A Picture', { facts: ['BELOW_COST'], currentPrice: 10 }),
      line(5, 'Cabbage', { facts: ['SELLING_FAST'], stock: 0 }),
    ]
    expect(ownerTopics(lines, 3)).toEqual([])
  })

  it('takes one of the three that sell most, another one each day', () => {
    const lines = [1, 2, 3, 4].map((id) =>
      line(id, ['Tomato', 'Cabbage', 'Broccoli', 'Radish (Mula)'][id - 1], {
        facts: ['SLOW'],
        soldWeek: id,
      }),
    )
    expect([0, 1, 2, 3].map((day) => ownerTopics(lines, day)[0].vegetable?.id)).toEqual([
      4, 3, 2, 4,
    ])
  })

  it('tells staff what is sold out and what is nearly gone', () => {
    const topics = staffTopics([
      item(1, 'Tomato', { stock: '2' }),
      item(2, 'Onion (Kanda)', {}),
      item(3, 'Broccoli', { stock: '0' }),
      item(4, 'Amla (Avla)', { stock: '0', pricePerUnit: null }),
      item(5, 'Cabbage', { stock: '0', available: false }),
    ])
    expect(topics.map((topic) => [topic.kind, topic.vegetable?.id])).toEqual([
      ['SOLD_OUT', 3],
      ['LOW_STOCK', 1],
    ])
    expect(hello(1).friend).not.toBe(hello(2).friend)
  })
})

describe('The vegetable that comes up', () => {
  const Page = () => {
    const go = useNavigate()
    return (
      <>
        <p data-testid="where">{useLocation().pathname + useLocation().search}</p>
        <button onClick={() => go('/staff/dashboard')}>to the dashboard</button>
        <button onClick={() => go('/staff/sale')}>to the counter</button>
      </>
    )
  }
  const open = (at = '/staff/dashboard') =>
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <MemoryRouter initialEntries={[at]}>
          <Page />
          <TalkingVegetableHost />
        </MemoryRouter>
      </QueryClientProvider>,
    )
  /** What was waiting for an answer gets it, and the page is drawn again. */
  const settle = () =>
    act(async () => {
      await new Promise((resolve) => setImmediate(resolve))
      await vi.advanceTimersByTimeAsync(0)
    })
  const later = async (ms: number) => {
    await settle()
    await act(() => vi.advanceTimersByTimeAsync(ms))
    for (let i = 0; i < 5; i++) await settle()
  }
  const vegetable = () => screen.queryByTestId('talking-vegetable')

  beforeEach(async () => {
    vi.restoreAllMocks()
    sessionStorage.clear()
    await i18n.changeLanguage('en')
    useAuthStore.setState({
      user: { userId: 1, fullName: 'Sample Owner', phone: '9000000001', roles: ['OWNER'] },
      activeRole: 'OWNER',
      isHydrated: true,
    })
    vi.spyOn(assistantApi, 'status').mockResolvedValue({
      enabled: true,
      role: 'OWNER',
      remainingToday: 100,
    })
    vi.spyOn(dailyPricesApi, 'get').mockResolvedValue({
      lines: [line(2, 'Onion (Kanda)', { facts: ['BELOW_COST'], currentPrice: 35 })],
    } as DailyPrices)
    // Loaded before the clock stands still.
    await import('@/features/assistant/components/TalkingVegetable')
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    // Its words stand there at once; how they are typed has a test of its own.
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduced-motion') }))
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('comes a moment after opening, writes its words, and leads to its own price', async () => {
    open()
    await later(1000)
    expect(vegetable()).not.toBeInTheDocument()
    await later(2500)
    expect(vegetable()).toHaveAttribute('data-topic', 'BELOW_COST')
    expect(screen.getByRole('status')).toHaveTextContent(
      "I'm Onion (Kanda)! You sell me for ₹35, but I cost ₹40. Shall we set a new price?",
    )
    fireEvent.click(screen.getByTestId('talking-do'))
    expect(screen.getByTestId('where')).toHaveTextContent('/staff/quick-entry?for=prices&only=2')
    expect(vegetable()).not.toBeInTheDocument()
  })

  it('hands its question over to the assistant', async () => {
    const asked = vi.fn()
    window.addEventListener(OPEN_ASSISTANT, asked, { once: true })
    open()
    await later(3500)
    fireEvent.click(screen.getByTestId('talking-ask'))
    expect((asked.mock.calls[0][0] as CustomEvent).detail).toBe(
      'What price should I set for Onion (Kanda), and why?',
    )
    expect(vegetable()).not.toBeInTheDocument()
  })

  it('says hello after the last topic, by name', async () => {
    open()
    await later(3500)
    fireEvent.click(screen.getByTestId('talking-next'))
    expect(vegetable()).toHaveAttribute('data-topic', 'HELLO')
    expect(screen.getByRole('status')).toHaveTextContent(/Sample! I'm your shop's AI helper/)
  })

  it('goes by itself, and comes only once', async () => {
    const first = open()
    await later(3500)
    expect(vegetable()).toBeInTheDocument()
    await later(20_000)
    expect(vegetable()).not.toBeInTheDocument()
    first.unmount()
    open()
    await later(10_000)
    expect(vegetable()).not.toBeInTheDocument()
  })

  it('stays away for the rest of the day after the cross', async () => {
    const first = open()
    await later(3500)
    fireEvent.click(screen.getByTestId('talking-close'))
    await later(1000)
    expect(vegetable()).not.toBeInTheDocument()
    first.unmount()
    // Another tab, later the same day.
    sessionStorage.clear()
    open()
    await later(10_000)
    expect(vegetable()).not.toBeInTheDocument()
  })

  it('never disturbs billing, and waits while a window is open', async () => {
    open('/staff/sale')
    await later(20_000)
    expect(vegetable()).not.toBeInTheDocument()

    const dialog = document.createElement('div')
    dialog.setAttribute('role', 'dialog')
    document.body.append(dialog)
    fireEvent.click(screen.getByText('to the dashboard'))
    await later(9000)
    expect(vegetable()).not.toBeInTheDocument()
    dialog.remove()
    await later(6000)
    expect(vegetable()).toBeInTheDocument()
    fireEvent.click(screen.getByText('to the counter'))
    expect(vegetable()).not.toBeInTheDocument()
  })

  it('does not come while the assistant is switched off', async () => {
    vi.spyOn(assistantApi, 'status').mockResolvedValue({
      enabled: false,
      role: 'OWNER',
      remainingToday: 0,
    })
    open()
    await later(20_000)
    expect(vegetable()).not.toBeInTheDocument()
  })
})

describe('Words that are being written', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })
  const Words = ({ text }: { text: string }) => {
    const { shown, isDone } = useTyped(text)
    return <p data-done={isDone}>{shown}</p>
  }
  const paragraph = () => document.querySelector('p')!

  it('come letter by letter, with the vowel signs of Marathi in their place', async () => {
    vi.useFakeTimers()
    const { rerender } = render(<Words text="मी भाजी" />)
    const seen = new Set<string>()
    for (let i = 0; i < 12; i++) {
      seen.add(paragraph().textContent ?? '')
      await act(() => vi.advanceTimersByTimeAsync(24))
    }
    expect([...seen]).toEqual(['', 'मी', 'मी ', 'मी भा', 'मी भाजी'])
    expect(paragraph()).toHaveAttribute('data-done', 'true')
    rerender(<Words text="Hello" />)
    expect(paragraph()).toHaveTextContent('')
  })

  it('stand there at once for who asked for less movement', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    render(<Words text="Hello" />)
    expect(paragraph()).toHaveTextContent('Hello')
  })
})
