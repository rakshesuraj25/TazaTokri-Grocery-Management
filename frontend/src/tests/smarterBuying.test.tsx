import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactElement } from 'react'
import { buyListApi, type BuyList, type FestivalNote } from '@/features/inventory/buyListApi'
import BuyListPage from '@/features/inventory/pages/BuyListPage'
import { priceEffectApi, type PriceEffectReport } from '@/features/pricing/priceEffectApi'
import PriceEffectPage from '@/features/pricing/pages/PriceEffectPage'
import { photoScore } from '@/features/ai/photoScore'
import { assistantApi } from '@/features/assistant/api'
import { QuestionCheckCard } from '@/features/assistant/components/QuestionCheckCard'
import { questionCheckApi } from '@/features/assistant/questionCheck'
import { useAuthStore } from '@/features/auth/store'

function show(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.restoreAllMocks()
  useAuthStore.setState({ user: { fullName: 'Owner', phone: '9876543210', roles: ['OWNER'] } })
})

const ekadashi: FestivalNote = {
  key: 'ekadashi',
  name: { en: 'Ekadashi', mr: 'एकादशी', hi: 'एकादशी' },
  from: '2027-01-18',
  to: '2027-01-18',
  inList: true,
  learnedItems: 0,
  items: [{ vegetableId: 3, nameEn: 'Potato', nameMr: 'बटाटा', nameHi: 'आलू' }],
}

const list = (over: Partial<BuyList> = {}): BuyList => ({
  forDate: '2027-01-17',
  coverDays: 1,
  itemCount: 2,
  estimatedTotal: '100.00',
  noHistoryCount: 0,
  groups: [
    {
      supplierId: 1,
      supplierName: 'Ramesh Mandi',
      estimatedTotal: '100.00',
      lines: [
        {
          vegetableId: 3,
          nameEn: 'Potato',
          nameMr: null,
          nameHi: null,
          unit: 'KG',
          currentStock: '0',
          avgDailyDemand: '10',
          suggestedQty: '15.0',
          rate: '20.00',
          rateDate: '2027-01-10',
          estimatedCost: '300.00',
          urgent: false,
          expectedDemand: '15.000',
          festival: true,
        },
        {
          vegetableId: 4,
          nameEn: 'Tomato',
          nameMr: null,
          nameHi: null,
          unit: 'KG',
          currentStock: '0',
          avgDailyDemand: '8',
          suggestedQty: '8.0',
          rate: '20.00',
          rateDate: '2027-01-10',
          estimatedCost: '160.00',
          urgent: false,
          expectedDemand: '8.000',
          festival: false,
        },
      ],
    },
  ],
  forecast: {
    ready: false,
    openDays: 12,
    neededDays: 60,
    inUse: false,
    averageMiss: null,
    weekdayMiss: null,
  },
  festivals: [ekadashi],
  festivalDatesUntil: '2099-12-23',
  ...over,
})

describe('buy list with weekdays and festivals (11.1, 11.2)', () => {
  it('shows the festival, asks for the extra the owner picks and marks the changed line', async () => {
    const user = userEvent.setup()
    const get = vi.spyOn(buyListApi, 'get').mockResolvedValue(list())
    show(<BuyListPage />)

    const panel = await screen.findByTestId('festival-panel')
    expect(within(panel).getByText('Ekadashi')).toBeInTheDocument()
    expect(within(panel).getByText('People usually buy: Potato')).toBeInTheDocument()
    expect(within(screen.getByTestId('buy-line-3')).getByText('Festival')).toBeInTheDocument()
    expect(screen.getByTestId('buy-line-3')).toHaveTextContent('15 kg expected')
    // Nothing special about tomato, so no extra words there.
    expect(screen.getByTestId('buy-line-4')).not.toHaveTextContent('expected')
    expect(get).toHaveBeenLastCalledWith(1, 0) // no extra unless the owner asks

    await user.click(screen.getByTestId('festival-extra-50'))
    await waitFor(() => expect(get).toHaveBeenLastCalledWith(1, 50))
    expect(screen.getByTestId('buy-line-3')).toBeInTheDocument() // the list did not disappear
  })

  it('offers no percent once the own sales decide for every vegetable', async () => {
    vi.spyOn(buyListApi, 'get').mockResolvedValue(
      list({ festivals: [{ ...ekadashi, learnedItems: 1 }] }),
    )
    show(<BuyListPage />)
    expect(await screen.findByText(/your own earlier sales decide/)).toBeInTheDocument()
    expect(screen.queryByTestId('festival-extra-50')).not.toBeInTheDocument()
  })

  it('says honestly whether busy weekdays are used', async () => {
    const get = vi.spyOn(buyListApi, 'get').mockResolvedValue(list())
    const first = show(<BuyListPage />)
    expect(await screen.findByTestId('weekday-note')).toHaveTextContent(
      'needs 60 days with sales and has 12',
    )
    first.unmount()
    const forecast = {
      ready: true,
      openDays: 80,
      neededDays: 60,
      inUse: true,
      averageMiss: 34,
      weekdayMiss: 21,
    }
    get.mockResolvedValue(list({ forecast }))
    const second = show(<BuyListPage />)
    expect(await screen.findByTestId('weekday-note')).toHaveTextContent(
      'about 21% off, against 34%',
    )
    second.unmount()
    get.mockResolvedValue(list({ forecast: { ...forecast, inUse: false } }))
    show(<BuyListPage />)
    expect(await screen.findByTestId('weekday-note')).toHaveTextContent('are not used')
  })

  it('warns when the festival dates run out, also with nothing to buy', async () => {
    vi.spyOn(buyListApi, 'get').mockResolvedValue(list({ festivalDatesUntil: '2020-01-01' }))
    const first = show(<BuyListPage />)
    expect(await screen.findByText(/Festival dates are only filled in until/)).toBeInTheDocument()
    first.unmount()
    vi.spyOn(buyListApi, 'get').mockResolvedValue(list({ groups: [], itemCount: 0 }))
    show(<BuyListPage />)
    expect(await screen.findByText('Nothing to buy')).toBeInTheDocument()
    expect(screen.getByTestId('festival-panel')).toBeInTheDocument()
  })
})

describe('price and sales (11.3)', () => {
  const report: PriceEffectReport = {
    lookBackDays: 90,
    neededDaysEach: 10,
    openDays: 70,
    notEnough: 4,
    lines: [
      {
        vegetableId: 1,
        nameEn: 'Tomato',
        nameMr: null,
        nameHi: null,
        unit: 'KG',
        better: 'CHEAPER',
        cheaper: { days: 30, price: '30.00', soldPerDay: '12.0', leftPerDay: '120' },
        dearer: { days: 28, price: '50.00', soldPerDay: '2.0', leftPerDay: '60' },
      },
      {
        vegetableId: 2,
        nameEn: 'Onion',
        nameMr: null,
        nameHi: null,
        unit: 'KG',
        better: 'NO_CLEAR_DIFFERENCE',
        cheaper: { days: 30, price: '20.00', soldPerDay: '9.0', leftPerDay: null },
        dearer: { days: 28, price: '24.00', soldPerDay: '8.0', leftPerDay: null },
      },
    ],
  }

  it('compares cheaper with dearer days and admits an unknown cost', async () => {
    vi.spyOn(priceEffectApi, 'get').mockResolvedValue(report)
    show(<PriceEffectPage />)
    const tomato = await screen.findByTestId('price-effect-1')
    expect(tomato).toHaveTextContent('₹30 → ₹50')
    expect(tomato).toHaveTextContent('Cheaper days')
    const onion = screen.getByTestId('price-effect-2')
    expect(onion).toHaveTextContent('Buying cost not known')
    expect(onion).toHaveTextContent('No clear difference')
    expect(screen.getByText(/not a proven cause/)).toBeInTheDocument()
  })

  it('says how many days are still needed', async () => {
    vi.spyOn(priceEffectApi, 'get').mockResolvedValue({ ...report, openDays: 12, lines: [] })
    show(<PriceEffectPage />)
    expect(await screen.findByText('Not enough days yet')).toBeInTheDocument()
    expect(screen.getByText(/at least 10 cheaper and 10 dearer days.*12 days/)).toBeInTheDocument()
  })
})

describe('bill photo score (11.4)', () => {
  const l = (
    vegetableId: number | null,
    quantity: string | number,
    ratePerUnit: string | number,
  ) => ({
    vegetableId,
    quantity,
    ratePerUnit,
  })

  it('counts a line right only when vegetable, amount and rate all match', () => {
    const read = [l(1, 10, 20), l(2, '5.0', '30.00'), l(3, 4, 15), l(null, 1, 1)]
    expect(
      photoScore(read, [l(1, '10', '20'), l(2, '5', '30'), l(3, '4', '16'), l(4, '1', '1')]),
    ).toEqual({ lines: 4, right: 2 })
  })

  it('counts missed and made-up lines as wrong', () => {
    expect(photoScore([l(1, 10, 20)], [l(1, 10, 20), l(2, 5, 30)])).toEqual({ lines: 2, right: 1 })
    expect(photoScore([l(1, 10, 20), l(2, 5, 30)], [l(1, 10, 20)])).toEqual({ lines: 2, right: 1 })
  })
})

describe('the fixed question check (11.5)', () => {
  const questions = [
    { id: 'sales', lang: 'en', question: 'What did we sell today?' },
    { id: 'price', lang: 'mr', question: 'आज भाव काय आहे?' },
    { id: 'busy', lang: 'en', question: 'A question Google never answers' },
  ]

  it('asks one question at a time, tries a busy one again and shows what was wrong', async () => {
    const user = userEvent.setup()
    vi.spyOn(assistantApi, 'status').mockResolvedValue({
      enabled: true,
      role: 'OWNER',
      remainingToday: 100,
    } as never)
    vi.spyOn(questionCheckApi, 'questions').mockResolvedValue(questions)
    const run = vi.spyOn(questionCheckApi, 'run').mockImplementation(async (id) => {
      if (id === 'busy') throw new Error('busy')
      return id === 'sales'
        ? { id, ok: true, problem: null, answer: '₹4,200' }
        : { id, ok: false, problem: 'WRONG_LANGUAGE', answer: 'It is 40.' }
    })
    show(<QuestionCheckCard gapMs={1} busyMs={1} />)

    await user.click(await screen.findByRole('button', { name: 'Start test' }))
    expect(await screen.findByText('1 of 3 answers right')).toBeInTheDocument()
    expect(run.mock.calls.map((c) => c[0])).toEqual(['sales', 'price', 'busy', 'busy'])
    expect(within(screen.getByTestId('check-sales')).getByLabelText('Right')).toBeInTheDocument()
    expect(screen.getByTestId('check-price')).toHaveTextContent(
      'It answered in the wrong language.',
    )
    expect(screen.getByTestId('check-price')).toHaveTextContent('It is 40.')
    expect(screen.getByTestId('check-busy')).toHaveTextContent('No answer from Google')
  })

  it('stops when asked and stays hidden while the assistant is off', async () => {
    const user = userEvent.setup()
    const status = vi
      .spyOn(assistantApi, 'status')
      .mockResolvedValue({ enabled: true, role: 'OWNER', remainingToday: 100 } as never)
    const load = vi.spyOn(questionCheckApi, 'questions').mockResolvedValue(questions)
    const run = vi
      .spyOn(questionCheckApi, 'run')
      .mockResolvedValue({ id: 'sales', ok: true, problem: null, answer: 'x' })
    const first = show(<QuestionCheckCard gapMs={100_000} />)
    await user.click(await screen.findByRole('button', { name: 'Start test' }))
    await screen.findByTestId('check-sales')
    await user.click(screen.getByRole('button', { name: 'Stop' }))
    expect(screen.getByText('1 of 1 answers right')).toBeInTheDocument()
    expect(run).toHaveBeenCalledTimes(1)
    first.unmount()

    load.mockClear()
    status.mockResolvedValue({ enabled: false, role: 'OWNER', remainingToday: 0 } as never)
    const { container } = show(<QuestionCheckCard />)
    await waitFor(() => expect(status).toHaveBeenCalledTimes(2))
    expect(container).toBeEmptyDOMElement()
    expect(load).not.toHaveBeenCalled()
  })
})
