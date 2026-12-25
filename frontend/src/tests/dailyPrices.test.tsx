import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import i18n from '@/i18n'
import { dailyPricesApi, type DailyPriceLine, type DailyPrices } from '@/features/pricing/dailyPrices'
import DailyPricesPage from '@/features/pricing/pages/DailyPricesPage'

const line = (id: number, nameEn: string, over: Partial<DailyPriceLine>): DailyPriceLine => ({
  vegetableId: id, nameEn, nameMr: null, nameHi: null, unit: 'KG', basis: 'CITY', cost: 19, cityPerKg: 19,
  allMarketsPerKg: 18.4, marketDate: '2026-12-24', currentPrice: 80, suggested: 25, changePercent: -69,
  bigChange: true, reason: 'ABOVE_USUAL', byAi: false, ...over,
})
const data: DailyPrices = {
  date: '2026-12-25',
  settings: { city: 'Pune', marginPercent: 20, extraPerKg: 0 },
  cities: ['Mumbai', 'Pune'],
  marketDate: '2026-12-24', marketOld: false, canFetch: false, aiOn: true, aiAt: null,
  lines: [
    line(1, 'Onion', {}),
    line(2, 'Okra', { currentPrice: 60, suggested: 66, changePercent: 10, bigChange: false, reason: 'MARKET_UP', byAi: true }),
  ],
  noCost: [{ vegetableId: 3, nameEn: 'Methi', nameMr: null, nameHi: null, unit: 'BUNCH' }],
}

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <DailyPricesPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('Daily price suggestions', () => {
  beforeEach(async () => {
    vi.restoreAllMocks()
    await i18n.changeLanguage('en')
    vi.spyOn(dailyPricesApi, 'get').mockResolvedValue(data)
  })

  it('shows cost, price now, suggestion and reason, and what has no suggestion', async () => {
    renderPage()
    const onion = await screen.findByTestId('daily-1')
    expect(onion).toHaveTextContent('Pune wholesale, with extra cost: ₹19/kg')
    expect(onion).toHaveTextContent('Our price is far above the market')
    expect(within(onion).getByRole('spinbutton')).toHaveValue(25)
    expect(screen.getByTestId('daily-no-cost')).toHaveTextContent('Methi')
  })

  it('changes only the ticked prices, as typed, and only after a yes', async () => {
    const apply = vi.spyOn(dailyPricesApi, 'apply').mockResolvedValue({ count: 1 })
    renderPage()
    const onion = await screen.findByTestId('daily-1')
    expect(screen.queryByTestId('daily-apply')).not.toBeInTheDocument()
    fireEvent.click(within(onion).getByRole('checkbox'))
    fireEvent.change(within(onion).getByRole('spinbutton'), { target: { value: '40' } })
    fireEvent.click(screen.getByTestId('daily-apply'))
    expect(apply).not.toHaveBeenCalled()
    fireEvent.click(await screen.findByTestId('daily-confirm'))
    await waitFor(() => expect(apply.mock.calls[0]?.[0]).toEqual([{ vegetableId: 1, price: '40.00' }]))
  })

  it('leaves big changes out of the quick tick', async () => {
    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: 'Tick the smaller changes (1)' }))
    expect(within(screen.getByTestId('daily-1')).getByRole('checkbox')).not.toBeChecked()
    expect(within(screen.getByTestId('daily-2')).getByRole('checkbox')).toBeChecked()
  })

  it('does not apply an empty price', async () => {
    renderPage()
    const onion = await screen.findByTestId('daily-1')
    fireEvent.click(within(onion).getByRole('checkbox'))
    fireEvent.change(within(onion).getByRole('spinbutton'), { target: { value: '' } })
    expect(screen.getByTestId('daily-apply')).toBeDisabled()
  })

  it('saves the city and margin, and shows the new list', async () => {
    const save = vi.spyOn(dailyPricesApi, 'saveSettings').mockResolvedValue({
      ...data,
      settings: { city: 'Mumbai', marginPercent: 30, extraPerKg: 0 },
      lines: [line(1, 'Onion', { suggested: 42 })],
    })
    renderPage()
    fireEvent.change(await screen.findByLabelText('City'), { target: { value: 'Mumbai' } })
    fireEvent.change(screen.getByLabelText('Margin (%)'), { target: { value: '30' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save and recalculate' }))
    await waitFor(() =>
      expect(save.mock.calls[0]?.[0]).toEqual({ city: 'Mumbai', marginPercent: '30', extraPerKg: '0' }),
    )
    await waitFor(() => expect(within(screen.getByTestId('daily-1')).getByRole('spinbutton')).toHaveValue(42))
  })
})
