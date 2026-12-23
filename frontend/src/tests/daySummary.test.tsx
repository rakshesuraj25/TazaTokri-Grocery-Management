import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import i18n from '@/i18n'
import { reportApi } from '@/features/report/api'
import { DaySummaryCard } from '@/features/report/components/DaySummaryCard'
import type { DaySummaryResponse } from '@/features/report/types'

const busyDay: DaySummaryResponse = {
  date: '2026-12-22',
  sales: '4500.00',
  yesterdaySales: '4000.00',
  changePercent: '13',
  counterBills: 31,
  onlineOrders: 9,
  topSeller: { vegetableId: 1, nameEn: 'Onion', nameMr: 'कांदा', nameHi: 'प्याज', unit: 'KG', qty: '60', amount: '1800.00' },
  mostWasted: { vegetableId: 2, nameEn: 'Tomato', nameMr: 'टोमॅटो', nameHi: 'टमाटर', unit: 'KG', qty: '10', amount: '250.00' },
  wastageCost: '316.00',
  profitAfterWastage: '724.00',
  warnings: [
    { code: 'CASH_DIFFERENCE', amount: '-150.00', count: null, date: '2026-12-22', items: [] },
    { code: 'CANCELLED_BILLS', amount: null, count: 3, date: '2026-12-22', items: [] },
    {
      code: 'BELOW_COST', amount: null, count: 1, date: '2026-12-22',
      items: [{ vegetableId: 3, nameEn: 'Coriander', nameMr: 'कोथिंबीर', nameHi: 'धनिया', unit: 'BUNCH', qty: '30', amount: '-40.00' }],
    },
    {
      code: 'SLOW_MOVERS', amount: '80.00', count: 1, date: '2026-12-20',
      items: [{ vegetableId: 5, nameEn: 'Methi', nameMr: 'मेथी', nameHi: 'मेथी', unit: 'BUNCH', qty: '8', amount: '80.00' }],
    },
  ],
}

function renderCard() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <DaySummaryCard />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe("Today's summary and warnings (4.3)", () => {
  beforeEach(async () => {
    vi.restoreAllMocks()
    await i18n.changeLanguage('en')
  })

  it('writes the day as short sentences and links each warning to where it is fixed', async () => {
    vi.spyOn(reportApi, 'getDaySummary').mockResolvedValue(busyDay)
    renderCard()
    const sentences = await screen.findByTestId('day-sentences')
    expect(sentences).toHaveTextContent('Sales today: ₹4,500, 13% more than yesterday (₹4,000).')
    expect(sentences).toHaveTextContent('Counter bills: 31 · Online orders: 9.')
    expect(sentences).toHaveTextContent('Most sold: Onion, 60 kg for ₹1,800.')
    expect(sentences).toHaveTextContent('Most wasted: Tomato, 10 kg (about ₹250 lost).')

    expect(screen.getByTestId('day-warning-CASH_DIFFERENCE')).toHaveTextContent('Cash was short by ₹150')
    expect(screen.getByTestId('day-warning-CASH_DIFFERENCE')).toHaveAttribute('href', '/staff/cash-closing')
    expect(screen.getByTestId('day-warning-CANCELLED_BILLS')).toHaveTextContent('Cancelled counter bills today: 3')
    expect(screen.getByTestId('day-warning-BELOW_COST')).toHaveTextContent('Coriander')
    expect(screen.getByTestId('day-warning-BELOW_COST')).toHaveAttribute('href', '/staff/pricing')
  })

  it('warns about vegetables in stock that stopped selling (5.2)', async () => {
    vi.spyOn(reportApi, 'getDaySummary').mockResolvedValue(busyDay)
    renderCard()
    const slow = await screen.findByTestId('day-warning-SLOW_MOVERS')
    expect(slow).toHaveTextContent('No sales since 20 Dec 2026, still in stock: Methi (about ₹80 of stock).')
    expect(slow).toHaveAttribute('href', '/staff/pricing')
  })

  it('uses the chosen language, including vegetable names', async () => {
    await i18n.changeLanguage('mr')
    vi.spyOn(reportApi, 'getDaySummary').mockResolvedValue(busyDay)
    renderCard()
    const sentences = await screen.findByTestId('day-sentences')
    expect(sentences).toHaveTextContent('कालपेक्षा 13% जास्त')
    expect(sentences).toHaveTextContent('कांदा')
    expect(screen.getByTestId('day-warning-BELOW_COST')).toHaveTextContent('कोथिंबीर')
    expect(screen.getByTestId('day-warning-SLOW_MOVERS')).toHaveTextContent('पासून विक्री नाही, पण स्टॉकमध्ये आहे: मेथी')
  })

  it('says so on a quiet day and shows no warnings', async () => {
    vi.spyOn(reportApi, 'getDaySummary').mockResolvedValue({
      ...busyDay, sales: '0', yesterdaySales: '0', changePercent: null, counterBills: 0, onlineOrders: 0,
      topSeller: null, mostWasted: null, wastageCost: '0', profitAfterWastage: '0', warnings: [],
    })
    renderCard()
    const card = await screen.findByTestId('day-summary')
    expect(within(card).getByText('No sales recorded yet today.')).toBeInTheDocument()
    expect(screen.queryByTestId('day-warnings')).not.toBeInTheDocument()
  })

  it('hides itself if the summary cannot be loaded', async () => {
    const get = vi.spyOn(reportApi, 'getDaySummary').mockRejectedValue(new Error('404'))
    renderCard()
    await vi.waitFor(() => expect(get).toHaveBeenCalled())
    expect(screen.queryByTestId('day-summary')).not.toBeInTheDocument()
  })
})
