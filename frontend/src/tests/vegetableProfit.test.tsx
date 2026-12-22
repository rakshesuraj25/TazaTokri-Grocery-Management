import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { reportApi } from '@/features/report/api'
import VegetableProfitPage from '@/features/report/pages/VegetableProfitPage'
import type { BusinessIntelligenceReportResponse, VegetableProfitLineDto } from '@/features/report/types'

const line = (over: Partial<VegetableProfitLineDto>): VegetableProfitLineDto => ({
  vegetableId: 1, nameEn: 'Tomato', nameMr: 'टोमॅटो', nameHi: 'टमाटर', baseUnit: 'KG',
  qtySold: '40', revenue: '1600.00', unitCost: '25.00', estimatedCost: '1000.00', grossProfit: '600.00',
  marginPercent: '37.5', wastageQty: '10', wastageCost: '250.00', wastagePercent: '20.0', netProfit: '350.00',
  lossMaking: false, ...over,
})

const report = (lines: VegetableProfitLineDto[]) =>
  ({ fromDate: '2026-12-16', toDate: '2026-12-22', vegetableProfit: lines }) as BusinessIntelligenceReportResponse

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <VegetableProfitPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('Profit by vegetable (4.2)', () => {
  beforeEach(() => vi.restoreAllMocks())

  it('shows profit, margin and wastage per vegetable and flags the ones losing money', async () => {
    const get = vi.spyOn(reportApi, 'getBusinessIntelligence').mockResolvedValue(
      report([
        line({
          vegetableId: 2, nameEn: 'Coriander', nameMr: null, nameHi: null, baseUnit: 'BUNCH', qtySold: '30',
          revenue: '300.00', marginPercent: '20.0', wastageQty: '20', wastageCost: '160.00', wastagePercent: '40.0',
          netProfit: '-100.00', lossMaking: true,
        }),
        line({}),
        line({
          vegetableId: 3, nameEn: 'Yam', nameMr: null, nameHi: null, unitCost: null, estimatedCost: null,
          grossProfit: null, marginPercent: null, wastageQty: '0', wastageCost: null, wastagePercent: '0.0',
          netProfit: null, revenue: '250.00', qtySold: '5',
        }),
      ]),
    )
    renderPage()

    const coriander = await screen.findByTestId('veg-profit-2')
    expect(within(coriander).getByText('Losing money')).toBeInTheDocument()
    expect(within(coriander).getByText('High wastage')).toBeInTheDocument()
    expect(screen.getByTestId('veg-profit-net-2')).toHaveTextContent('-₹100')

    const tomato = screen.getByTestId('veg-profit-1')
    expect(within(tomato).queryByText('Losing money')).not.toBeInTheDocument()
    expect(within(tomato).getByText('37.5% margin')).toBeInTheDocument()
    expect(screen.getByTestId('veg-profit-net-1')).toHaveTextContent('₹350')

    expect(within(screen.getByTestId('veg-profit-3')).getByText(/profit is unknown/i)).toBeInTheDocument()

    const summary = screen.getByTestId('veg-profit-summary')
    expect(summary).toHaveTextContent('₹250') // 350 - 100
    expect(summary).toHaveTextContent('₹410') // 250 + 160 wasted
    expect(get).toHaveBeenCalledTimes(1)
  })

  it('switches between the last 7 and 30 days', async () => {
    const user = userEvent.setup()
    const get = vi.spyOn(reportApi, 'getBusinessIntelligence').mockResolvedValue(report([line({})]))
    renderPage()
    await screen.findByTestId('veg-profit-1')
    const [from7, to7] = get.mock.calls[0]!
    await user.click(screen.getByTestId('veg-profit-period-30'))
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2))
    const [from30, to30] = get.mock.calls[1]!
    expect(to30).toBe(to7)
    const days = (a?: string, b?: string) => (Date.parse(b!) - Date.parse(a!)) / 86_400_000
    expect(days(from7, to7)).toBe(6)
    expect(days(from30, to30)).toBe(29)
  })

  it('explains when there is nothing yet', async () => {
    vi.spyOn(reportApi, 'getBusinessIntelligence').mockResolvedValue(report([]))
    renderPage()
    expect(await screen.findByText('No sales or wastage yet')).toBeInTheDocument()
  })
})
