import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { assistantApi } from '@/features/assistant/api'
import type { AssistantAnswer } from '@/features/assistant/types'
import { useAuthStore } from '@/features/auth/store'
import type { StaffCatalogItem } from '@/features/catalog/types'
import {
  dailyPricesApi,
  type DailyPriceLine,
  type DailyPrices,
} from '@/features/pricing/dailyPrices'
import { seenPricesApi } from '@/features/pricing/seenPrices'
import { inventoryApi } from '@/features/inventory/api'
import { purchaseApi } from '@/features/purchase/api'
import type { PurchaseResponse, VegetableRates } from '@/features/purchase/types'
import QuickEntryPage from '@/features/quick-entry/pages/QuickEntryPage'
import { stockCountApi, type StockCount } from '@/features/stock-count/api'
import i18n from '@/i18n'
import { api } from '@/lib/api'
import { todayIST } from '@/lib/dates'

const vegetable = (
  id: number,
  nameEn: string,
  nameMr: string,
  over: Partial<StaffCatalogItem> = {},
): StaffCatalogItem => ({
  id,
  nameEn,
  nameMr,
  nameHi: nameMr,
  category: 'Vegetables',
  baseUnit: 'KG',
  pricePerUnit: '30.00',
  stock: '12.000',
  available: true,
  options: [],
  ...over,
})
const CATALOG = [
  vegetable(1, 'Tomato', 'टोमॅटो'),
  vegetable(2, 'Onion (Kanda)', 'कांदा', { pricePerUnit: '38.00' }),
  vegetable(3, 'Fresh Coriander', 'कोथिंबीर', { baseUnit: 'BUNCH', pricePerUnit: '15.00' }),
  vegetable(4, 'Broccoli', 'ब्रोकोली', { pricePerUnit: null, stock: '0' }),
]

const line = (id: number, over: Partial<DailyPriceLine>): DailyPriceLine => ({
  vegetableId: id,
  nameEn: CATALOG[id - 1].nameEn,
  nameMr: null,
  nameHi: null,
  unit: 'KG',
  basis: 'PURCHASE',
  cost: 28,
  cityPerKg: null,
  allMarketsPerKg: null,
  marketDate: null,
  currentPrice: 30,
  suggested: 36,
  changePercent: 20,
  bigChange: false,
  reason: 'STEADY',
  byAi: false,
  ...over,
})
const DAILY: DailyPrices = {
  date: '2026-12-28',
  settings: { city: 'Pune', marginPercent: 20, extraPerKg: 0 },
  cities: ['Pune'],
  marketDate: null,
  marketOld: false,
  canFetch: false,
  aiOn: true,
  aiAt: '2026-12-28T03:00:00Z',
  lines: [line(1, {}), line(4, { basis: 'CITY', cost: 55, currentPrice: null, suggested: 79 })],
  noCost: [],
}

const RATES: VegetableRates[] = [
  {
    vegetableId: 2,
    vegetable: 'Onion (Kanda)',
    unit: 'KG',
    suppliers: [
      {
        supplierId: 7,
        supplierName: 'Sample Traders',
        lastRate: '18.00',
        lastDate: '2026-12-26',
        lowestRate: '17.00',
        averageRate: '18.00',
        purchases: 4,
        cheapestLastRate: true,
      },
    ],
  },
]

const answer = (over: Partial<AssistantAnswer>): AssistantAnswer => ({
  text: 'Done',
  tools: [],
  basket: null,
  remainingToday: 100,
  ...over,
})

/** The screen of a PC, where the list to check always stands beside the board. */
function usePc() {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(min-width: 1024px)',
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
}

function open(
  search = '',
  { role = 'OWNER', state }: { role?: 'OWNER' | 'STAFF'; state?: unknown } = {},
) {
  useAuthStore.setState({
    user: { userId: 1, fullName: 'Sample Person', phone: '9000000001', roles: [role] },
    activeRole: role,
    isHydrated: true,
  })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[{ pathname: '/staff/quick-entry', search, state }]}>
        <Routes>
          <Route path="/staff/quick-entry" element={<QuickEntryPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}
const type = async (text: string) =>
  fireEvent.change(await screen.findByTestId('entry-text'), { target: { value: text } })

beforeEach(async () => {
  vi.restoreAllMocks()
  sessionStorage.clear()
  await i18n.changeLanguage('en')
  usePc()
  window.scrollTo = vi.fn()
  const get = api.get
  vi.spyOn(api, 'get').mockImplementation((url: string, ...rest: unknown[]) => {
    if (url === '/api/staff/catalog') return Promise.resolve(CATALOG) as never
    if (url.startsWith('/api/suppliers/rate-comparison')) return Promise.resolve(RATES) as never
    return get(url, ...(rest as []))
  })
  vi.spyOn(assistantApi, 'status').mockResolvedValue({
    enabled: true,
    role: 'OWNER',
    remainingToday: 100,
  })
  vi.spyOn(dailyPricesApi, 'get').mockResolvedValue(DAILY)
  vi.spyOn(purchaseApi, 'listSuppliers').mockResolvedValue([
    { id: 5, name: 'Other Farm', type: 'FARMER', active: true },
    { id: 7, name: 'Sample Traders', type: 'VENDOR', active: true },
  ] as never)
})
afterEach(() => vi.unstubAllGlobals())

describe('What the city pays', () => {
  it('saves prices of other shops without touching our own, and says that suggestions follow', async () => {
    vi.spyOn(seenPricesApi, 'get').mockResolvedValue([
      { vegetableId: 2, price: '45.00', seenOn: '2026-12-27' },
    ])
    const save = vi.spyOn(seenPricesApi, 'save').mockResolvedValue([])
    const apply = vi.spyOn(dailyPricesApi, 'apply')
    open('?for=city')
    expect(await screen.findByTestId('entry-tile-2')).toHaveTextContent('₹45')
    expect(screen.getByTestId('entry-tile-1')).toHaveTextContent('?')
    // A price that is wrong can be taken away, but only where there is one.
    fireEvent.click(screen.getByTestId('entry-tile-2'))
    fireEvent.click(await screen.findByRole('button', { name: 'Take it away' }))
    await type('tomato 42')
    expect(screen.getByTestId('check-1')).toHaveTextContent('we sell at ₹30')
    fireEvent.click(screen.getByTestId('city-save'))
    await waitFor(() => expect(save).toHaveBeenCalled())
    expect(save.mock.calls[0][0]).toEqual([
      { vegetableId: 1, price: '42.00' },
      { vegetableId: 2, price: '0.00' },
    ])
    expect(await screen.findByTestId('entry-saved')).toHaveTextContent('2 city prices saved')
    expect(apply).not.toHaveBeenCalled()
  })

  it('is only for the owner', async () => {
    open('?for=city', { role: 'STAFF' })
    expect(await screen.findByTestId('entry-text')).toBeInTheDocument()
    expect(screen.queryByTestId('entry-tab-city')).not.toBeInTheDocument()
    expect(screen.queryByTestId('city-save')).not.toBeInTheDocument()
  })

  it('warns when a new price is far below the city, and when a bunch costs like a kilo', async () => {
    vi.spyOn(dailyPricesApi, 'get').mockResolvedValue({
      ...DAILY,
      lines: [
        line(1, { cost: 8, citySells: 30, citySeenOn: '2026-12-28' }),
        line(2, { cost: 19, citySells: 39 }),
      ],
    })
    open()
    await screen.findByTestId('entry-suggest')
    await type('tomato 20\nonion 36\ncoriander 120')
    expect(screen.getByTestId('check-1')).toHaveTextContent('Less than other shops: ₹30 (28 Dec)')
    // A little below an estimate is nothing to worry about.
    expect(screen.getByTestId('check-2')).not.toHaveTextContent('Less than')
    expect(screen.getByTestId('check-3')).toHaveTextContent('looks like the price of a kilo')
  })

  it('leaves big changes out of "fill in all" and shows them one by one', async () => {
    vi.spyOn(dailyPricesApi, 'get').mockResolvedValue({
      ...DAILY,
      lines: [line(1, {}), line(2, { suggested: 20, bigChange: true, citySells: 20 })],
    })
    open()
    fireEvent.click(await screen.findByTestId('entry-suggest'))
    expect(screen.getByTestId('check-1')).toHaveTextContent('₹36')
    expect(screen.queryByTestId('check-2')).not.toBeInTheDocument()
    fireEvent.click(screen.getByTestId('entry-big-changes'))
    expect(await screen.findByText(/in the city about ₹20/)).toBeInTheDocument()
  })
})

describe('Many prices at once', () => {
  it('reads what was typed, shows the old and the new price, saves them, and takes them back', async () => {
    const apply = vi.spyOn(dailyPricesApi, 'apply').mockResolvedValue({ count: 2 })
    open()
    await type('टोमॅटो ३५\nonion 40')
    expect(screen.getByTestId('entry-tile-1')).toHaveTextContent('₹35')
    expect(screen.getByTestId('check-1')).toHaveTextContent('₹30₹35')
    expect(screen.getByTestId('check-2')).toHaveTextContent('₹38₹40')
    expect(apply).not.toHaveBeenCalled()

    fireEvent.click(screen.getByTestId('entry-save'))
    expect(await screen.findByTestId('entry-saved')).toHaveTextContent('2 prices saved')
    expect(apply.mock.calls[0]?.[0]).toEqual([
      { vegetableId: 1, price: '35.00', byHand: true },
      { vegetableId: 2, price: '40.00', byHand: true },
    ])
    expect(screen.queryByTestId('check-list')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    await waitFor(() => expect(screen.queryByTestId('entry-saved')).not.toBeInTheDocument())
    expect(apply.mock.calls[1]?.[0]).toEqual([
      { vegetableId: 1, price: '30.00', byHand: true },
      { vegetableId: 2, price: '38.00', byHand: true },
    ])
  })

  it('warns below the cost and about a big change, but leaves the decision to the owner', async () => {
    open()
    await type('tomato 20, onion 38')
    const row = await screen.findByTestId('check-1')
    expect(row).toHaveTextContent('Less than you paid: ₹28')
    expect(row).toHaveTextContent('33% less than now')
    // The same price as now is no change.
    expect(screen.queryByTestId('check-2')).not.toBeInTheDocument()
    expect(screen.getByTestId('entry-save')).toBeEnabled()
  })

  it('takes a price by tapping, one vegetable after the other', async () => {
    open()
    fireEvent.click(await screen.findByTestId('entry-tile-1'))
    const pad = await screen.findByTestId('number-pad')
    expect(pad).toHaveTextContent('Now ₹30 /kg · you paid ₹28')
    fireEvent.click(within(pad).getByRole('button', { name: '4' }))
    fireEvent.click(within(pad).getByRole('button', { name: '2' }))
    expect(screen.getByTestId('pad-price')).toHaveTextContent('₹42 /kg')
    fireEvent.click(within(pad).getByRole('button', { name: '+2' }))
    expect(screen.getByTestId('pad-price')).toHaveTextContent('₹44 /kg')

    // First its stock, then the next vegetable.
    fireEvent.click(screen.getByTestId('pad-next'))
    expect(screen.getByTestId('pad-stock')).toHaveTextContent('12 kg')
    fireEvent.click(screen.getByTestId('pad-next'))
    expect(await screen.findByText('Now ₹38 /kg')).toBeInTheDocument()
    // On a PC the keys of the keyboard do the same.
    fireEvent.keyDown(window, { key: '3' })
    fireEvent.keyDown(window, { key: '9' })
    expect(screen.getByTestId('pad-price')).toHaveTextContent('₹39 /kg')
    fireEvent.click(within(screen.getByTestId('number-pad')).getByRole('button', { name: 'Done' }))
    expect(await screen.findByTestId('check-1')).toHaveTextContent('₹44')
    expect(screen.getByTestId('check-2')).toHaveTextContent('₹39')
  })

  describe('and the stock on the same tap', () => {
    const counted = (difference: string): StockCount => ({
      id: 1,
      appQuantity: '12.000',
      countedQuantity: '20.000',
      difference,
      status: 'ACCEPTED',
      countedAt: '2026-12-28T05:00:00Z',
    })
    const setStock = async (id: number, ...keys: string[]) => {
      fireEvent.click(await screen.findByTestId(`entry-tile-${id}`))
      const pad = within(await screen.findByTestId('number-pad'))
      fireEvent.click(screen.getByTestId('pad-stock'))
      for (const name of keys) fireEvent.click(pad.getByRole('button', { name }))
      fireEvent.click(pad.getByRole('button', { name: 'Done' }))
    }

    it('saves it as a count, not as a price, and takes only the difference back', async () => {
      const apply = vi.spyOn(dailyPricesApi, 'apply')
      const count = vi.spyOn(stockCountApi, 'count').mockResolvedValue(counted('8.000'))
      const adjust = vi.spyOn(inventoryApi, 'recordAdjustment').mockResolvedValue({})
      open()
      await setStock(1, '2', '0')
      expect(await screen.findByTestId('check-1')).toHaveTextContent('12 kg20 kg')
      expect(count).not.toHaveBeenCalled()

      fireEvent.click(screen.getByTestId('entry-save'))
      await screen.findByTestId('entry-saved')
      expect(count.mock.calls[0]?.[0]).toEqual({ vegetableId: 1, counted: '20' })
      expect(apply).not.toHaveBeenCalled()

      fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
      await waitFor(() => expect(screen.queryByTestId('entry-saved')).not.toBeInTheDocument())
      expect(adjust.mock.calls[0]?.[0]).toMatchObject({ vegetableId: '1', quantity: '-8' })
      expect(apply).not.toHaveBeenCalled()
    })

    it('sets a vegetable to sold out with one press', async () => {
      const count = vi.spyOn(stockCountApi, 'count').mockResolvedValue(counted('-12.000'))
      open()
      await setStock(1, 'Sold out')
      fireEvent.click(await screen.findByTestId('entry-save'))
      await waitFor(() =>
        expect(count.mock.calls[0]?.[0]).toEqual({ vegetableId: 1, counted: '0' }),
      )
    })

    it('keeps what was not saved when the connection breaks, and saves only that next time', async () => {
      const apply = vi.spyOn(dailyPricesApi, 'apply').mockResolvedValue({ count: 1 })
      const count = vi
        .spyOn(stockCountApi, 'count')
        .mockResolvedValueOnce(counted('8.000'))
        .mockRejectedValueOnce(new Error('offline'))
        .mockResolvedValueOnce(counted('8.000'))
      open()
      await setStock(1, '2', '0')
      await setStock(2, '2', '0')
      await type('tomato 35')
      fireEvent.click(screen.getByTestId('entry-save'))
      expect(await screen.findByRole('alert')).toBeInTheDocument()
      expect(screen.queryByTestId('check-1')).not.toBeInTheDocument()
      expect(screen.getByTestId('check-2')).toHaveTextContent('20 kg')

      fireEvent.click(screen.getByTestId('entry-save'))
      await waitFor(() => expect(count).toHaveBeenCalledTimes(3))
      expect(count.mock.calls[2]?.[0]).toEqual({ vegetableId: 2, counted: '20' })
      expect(apply).toHaveBeenCalledTimes(1)
    })
  })

  it('fills in the suggested prices and says in the history where they came from', async () => {
    const apply = vi.spyOn(dailyPricesApi, 'apply').mockResolvedValue({ count: 2 })
    const askAi = vi.spyOn(dailyPricesApi, 'askAi')
    open()
    fireEvent.click(await screen.findByTestId('entry-suggest'))
    expect(await screen.findByTestId('check-4')).toHaveTextContent('₹79')
    expect(askAi).not.toHaveBeenCalled()
    await type('tomato 37')
    fireEvent.click(screen.getByTestId('entry-save'))
    await waitFor(() =>
      expect(apply.mock.calls[0]?.[0]).toEqual([
        { vegetableId: 1, price: '37.00', byHand: true },
        { vegetableId: 4, price: '79.00', byHand: false },
      ]),
    )
  })

  it('lets the AI look at the prices first when it has not done so today', async () => {
    vi.spyOn(dailyPricesApi, 'get').mockResolvedValue({ ...DAILY, aiAt: null })
    const askAi = vi
      .spyOn(dailyPricesApi, 'askAi')
      .mockResolvedValue({ ...DAILY, lines: [line(1, { suggested: 34, byAi: true })] })
    open()
    fireEvent.click(await screen.findByTestId('entry-suggest'))
    expect(await screen.findByTestId('check-1')).toHaveTextContent('₹34')
    expect(askAi).toHaveBeenCalledOnce()
  })

  it('takes over the prices that the assistant prepared, and still saves nothing by itself', async () => {
    const apply = vi.spyOn(dailyPricesApi, 'apply')
    const prices = [{ vegetableId: 3, name: 'Fresh Coriander', unit: 'BUNCH', now: 15, price: 17 }]
    open('?for=prices', { state: { prices } })
    expect(await screen.findByTestId('check-3')).toHaveTextContent('₹15₹17')
    expect(apply).not.toHaveBeenCalled()
  })

  it('asks the AI only on a press, when our own rules could not read the words', async () => {
    const ask = vi.spyOn(assistantApi, 'ask').mockResolvedValueOnce(
      answer({
        text: 'Coriander ₹20. Methi has no price yet, so I left it out.',
        prices: [{ vegetableId: 3, name: 'Fresh Coriander', unit: 'BUNCH', now: 15, price: 20 }],
      }),
    )
    open()
    await type('make all the leafy ones five rupees dearer please')
    expect(ask).not.toHaveBeenCalled()
    fireEvent.click(screen.getByTestId('entry-ask-ai'))
    expect(await screen.findByTestId('check-3')).toHaveTextContent('₹20')
    expect(ask.mock.calls[0][0].question).toContain('all the leafy ones five rupees dearer')
    expect(screen.getByText(/Methi has no price yet/)).toBeInTheDocument()

    // Nothing filled in: its words are shown instead.
    ask.mockResolvedValueOnce(answer({ text: 'Which vegetables do you mean?' }))
    await type('make them somehow nicer for the festival')
    fireEvent.click(screen.getByTestId('entry-ask-ai'))
    expect(await screen.findByText('Which vegetables do you mean?')).toBeInTheDocument()
  })

  it('keeps what was filled in when somebody has to leave the page', async () => {
    const first = open()
    await type('tomato 41')
    fireEvent.click(screen.getByTestId('entry-take'))
    expect(screen.getByTestId('entry-text')).toHaveValue('')
    first.unmount()
    open()
    expect(await screen.findByTestId('check-1')).toHaveTextContent('₹41')
  })

  it('opens the list from a bar at the bottom on a phone', async () => {
    vi.unstubAllGlobals()
    open()
    await type('tomato 41')
    expect(screen.queryByTestId('check-list')).not.toBeInTheDocument()
    expect(screen.getByText('1 new price')).toBeInTheDocument()
    fireEvent.click(screen.getByTestId('open-check'))
    expect(await screen.findByTestId('check-1')).toHaveTextContent('₹41')
  })
})

describe('Speaking instead of typing', () => {
  class FakeSpeech {
    static last: FakeSpeech
    lang = ''
    onresult: ((event: unknown) => void) | null = null
    onerror: ((event: { error: string }) => void) | null = null
    onend: (() => void) | null = null
    starts = 0
    constructor() {
      FakeSpeech.last = this
    }
    start() {
      this.starts++
    }
    stop() {
      this.onend?.()
    }
    abort() {}
    say(transcript: string, isFinal = true) {
      act(() => this.onresult?.({ results: [Object.assign([{ transcript }], { isFinal })] }))
    }
    pause() {
      act(() => this.onend?.())
    }
  }

  it('writes down the words, fills in the price, and goes on listening until somebody stops it', async () => {
    vi.stubGlobal('SpeechRecognition', FakeSpeech)
    open()
    fireEvent.click(await screen.findByRole('radio', { name: 'मराठी' }))
    fireEvent.click(screen.getByTestId('entry-speak'))
    const speech = FakeSpeech.last
    expect(speech.lang).toBe('mr-IN')
    speech.say('टोमॅटो', false)
    expect(screen.getByTestId('entry-text')).toHaveValue('टोमॅटो')
    speech.say('टोमॅटो पस्तीस रुपये')
    speech.pause()
    expect(await screen.findByTestId('check-1')).toHaveTextContent('₹35')
    expect(speech.starts).toBe(2)
    fireEvent.click(screen.getByTestId('entry-speak'))
    expect(screen.getByTestId('entry-speak')).toHaveAttribute('aria-pressed', 'false')
  })

  it('says what to do when the microphone is not allowed', async () => {
    vi.stubGlobal('SpeechRecognition', FakeSpeech)
    open()
    fireEvent.click(await screen.findByTestId('entry-speak'))
    act(() => FakeSpeech.last.onerror?.({ error: 'not-allowed' }))
    FakeSpeech.last.pause()
    expect(await screen.findByRole('alert')).toHaveTextContent('The microphone is switched off')
  })

  it('leaves the button out where the browser cannot listen', async () => {
    open()
    await screen.findByTestId('entry-text')
    expect(screen.queryByTestId('entry-speak')).not.toBeInTheDocument()
  })
})

describe('What came to the shop', () => {
  it('knows the supplier and the rate of last time, saves one purchase, and leads on to the prices', async () => {
    const create = vi
      .spyOn(purchaseApi, 'createPurchase')
      .mockResolvedValue({ id: 77, totalCost: '1100.00' } as PurchaseResponse)
    open('?for=stock')
    await type('onion 50 kg\ncoriander 20 bunches 6 rupees')
    const onion = screen.getByTestId('check-2')
    await waitFor(() => expect(onion).toHaveTextContent('50 kg × ₹18 = ₹900.00'))
    expect(onion).toHaveTextContent('Rate from last time')
    expect(screen.getByTestId('check-3')).toHaveTextContent('₹120.00')
    await waitFor(() => expect(screen.getByLabelText('Supplier')).toHaveValue('7'))
    fireEvent.change(screen.getByLabelText('Transport ₹'), { target: { value: '80' } })

    fireEvent.click(screen.getByTestId('entry-save'))
    const note = await screen.findByTestId('entry-saved')
    expect(note).toHaveTextContent('2 vegetables added to the stock, ₹1,100.00')
    expect(create).toHaveBeenCalledOnce()
    expect(create.mock.calls[0][0]).toMatchObject({
      supplierId: '7',
      purchaseDate: todayIST(),
      transportCost: '80.00',
      items: [
        { vegetableId: 2, quantity: '50', ratePerUnit: '18.00' },
        { vegetableId: 3, quantity: '20', ratePerUnit: '6.00' },
      ],
    })
    expect(within(note).getByRole('link', { name: 'Set their selling prices' })).toHaveAttribute(
      'href',
      '/staff/quick-entry?for=prices&only=2,3',
    )
  })

  it('takes the transport cost from the words, keeps it, and lets a person change it', async () => {
    const create = vi
      .spyOn(purchaseApi, 'createPurchase')
      .mockResolvedValue({ id: 79, totalCost: '975.00' } as PurchaseResponse)
    const first = open('?for=stock')
    const words = 'onion 50 kg 18 rupees\ntransport 60'
    await type(words)
    const cost = () => screen.getByLabelText('Transport ₹')
    expect(cost()).toHaveValue('60')
    expect(screen.getByText('₹960.00')).toBeInTheDocument()
    fireEvent.click(screen.getByTestId('entry-take'))
    expect(screen.getByTestId('entry-text')).toHaveValue('')
    first.unmount()

    // Somebody was called away and comes back.
    open('?for=stock')
    await screen.findByTestId('check-2')
    expect(cost()).toHaveValue('60')
    fireEvent.change(cost(), { target: { value: '' } })
    await type(words)
    expect(cost()).toHaveValue('')
    fireEvent.change(cost(), { target: { value: '75' } })
    fireEvent.click(screen.getByTestId('entry-save'))
    await screen.findByTestId('entry-saved')
    expect(create.mock.calls[0][0].transportCost).toBe('75.00')
  })

  it('keeps the transport cost when the AI fills in the rest', async () => {
    vi.spyOn(assistantApi, 'ask').mockResolvedValueOnce(
      answer({
        text: 'Onion 150 kg at ₹18.',
        forms: [
          {
            supplierId: 7,
            supplierName: 'Sample Farmer',
            items: [
              { vegetableId: 2, name: 'Onion', unit: 'KG', quantity: '150.000', rate: '18.00' },
            ],
            estimatedTotal: '2700.00',
          },
        ],
      }),
    )
    open('?for=stock')
    await type('onion 3 sacks at eighteen\ntransport 60')
    fireEvent.click(await screen.findByTestId('entry-ask-ai'))
    expect(await screen.findByText('Onion 150 kg at ₹18.')).toBeInTheDocument()
    expect(screen.getByTestId('check-2')).toHaveTextContent('150 kg × ₹18 = ₹2,700.00')
    expect(screen.getByLabelText('Transport ₹')).toHaveValue('60')
  })

  it('does not save without a rate or without a supplier', async () => {
    open('?for=stock')
    await type('broccoli 5 kg')
    expect(await screen.findByTestId('check-4')).toHaveTextContent('Rate is missing')
    expect(screen.getByTestId('entry-save')).toBeDisabled()
    expect(screen.getByTestId('entry-save')).toHaveTextContent('1 rate is still missing')
    await type('broccoli 5 kg 60 rupees')
    expect(screen.getByTestId('entry-save')).toBeDisabled()
    expect(screen.getByTestId('entry-save')).toHaveTextContent('Choose the supplier')
    fireEvent.change(await screen.findByLabelText('Supplier'), { target: { value: '5' } })
    expect(screen.getByTestId('entry-save')).toBeEnabled()
  })

  it('saves a delivery only once, also when the first try got no answer', async () => {
    const create = vi
      .spyOn(purchaseApi, 'createPurchase')
      .mockRejectedValueOnce(new Error('Connection lost'))
      .mockResolvedValueOnce({ id: 78, totalCost: '180.00' } as PurchaseResponse)
    open('?for=stock')
    await type('onion 10')
    await waitFor(() => expect(screen.getByTestId('entry-save')).toBeEnabled())
    fireEvent.click(screen.getByTestId('entry-save'))
    await waitFor(() => expect(create).toHaveBeenCalledOnce())
    await waitFor(() => expect(screen.getByTestId('entry-save')).toBeEnabled())
    // Still filled in, so nobody has to type it again.
    expect(screen.getByTestId('check-2')).toBeInTheDocument()
    fireEvent.click(screen.getByTestId('entry-save'))
    await screen.findByTestId('entry-saved')
    const [first, second] = create.mock.calls.map(([body]) => body.idempotencyKey)
    expect(first).toBeTruthy()
    expect(second).toBe(first)
  })

  it('shows staff only the stock, without older rates and prices', async () => {
    open('?for=prices', { role: 'STAFF' })
    expect(await screen.findByRole('heading', { name: 'Add stock' })).toBeInTheDocument()
    expect(screen.queryByTestId('entry-tab-prices')).not.toBeInTheDocument()
    await type('onion 10')
    expect(await screen.findByTestId('check-2')).toHaveTextContent('Rate is missing')
    const asked = vi.mocked(api.get).mock.calls.map(([url]) => url)
    expect(asked.some((url) => url.includes('rate-comparison'))).toBe(false)
    expect(dailyPricesApi.get).not.toHaveBeenCalled()
  })
})
