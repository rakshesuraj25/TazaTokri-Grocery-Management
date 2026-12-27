import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import i18n from '@/i18n'
import { api } from '@/lib/api'
import { ALL_MARKETS, mandiApi } from '@/features/mandi/api'
import MandiPricesPage from '@/features/mandi/pages/MandiPricesPage'
import type { MandiComparison } from '@/features/mandi/types'

const comparison: MandiComparison = {
  date: '2026-12-22',
  dates: ['2026-12-22', '2026-12-21'],
  markets: ['APMC Kolhapur', 'APMC Pune'],
  market: 'APMC Pune',
  nearestMarket: 'APMC Pune',
  missingMarket: null,
  lines: [
    {
      commodity: 'Onion', markets: 2, mandiMinPerKg: '18.00', mandiModalPerKg: '20.00', mandiMaxPerKg: '26.00',
      vegetableId: 2, nameEn: 'Onion', nameMr: 'कांदा', nameHi: 'प्याज', baseUnit: 'KG', ourPrice: '18.00',
      ourVsMandiPercent: -10, flag: 'BELOW_MANDI',
    },
    {
      commodity: 'Tomato', markets: 2, mandiMinPerKg: null, mandiModalPerKg: '25.00', mandiMaxPerKg: null,
      vegetableId: 1, nameEn: 'Tomato', nameMr: 'टोमॅटो', nameHi: 'टमाटर', baseUnit: 'KG', ourPrice: '40.00',
      ourVsMandiPercent: 60, flag: 'OK',
    },
  ],
  unmatched: ['Garlic'],
}

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <MandiPricesPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('Mandi prices (5.6)', () => {
  beforeEach(async () => {
    vi.restoreAllMocks()
    await i18n.changeLanguage('en')
  })

  it('shows our price next to the mandi price per kg, problems first, and unmatched names', async () => {
    vi.spyOn(mandiApi, 'compare').mockResolvedValue(comparison)
    renderPage()
    const onion = await screen.findByTestId('mandi-2')
    expect(onion).toHaveTextContent('Mandi ₹20/kg · range ₹18–₹26')
    expect(onion).toHaveTextContent('Ours ₹18/kg')
    expect(screen.getByTestId('mandi-flag-2')).toHaveTextContent('10% below mandi')
    expect(screen.getByTestId('mandi-flag-1')).toHaveTextContent('60% above mandi')
    expect(screen.getByTestId('mandi-unmatched')).toHaveTextContent('Garlic')
  })

  it('starts on the nearest mandi, listed first, with all markets still on offer', async () => {
    const compare = vi.spyOn(mandiApi, 'compare').mockResolvedValue(comparison)
    renderPage()
    const select = await screen.findByTestId<HTMLSelectElement>('mandi-market')
    expect(compare).toHaveBeenCalledWith(null, null) // not chosen: the server picks
    expect(select).toHaveDisplayValue('APMC Pune (nearest)')
    expect([...select.options].map((o) => o.text)).toEqual([
      'APMC Pune (nearest)',
      'All markets (average of 2)',
      'APMC Kolhapur',
    ])
    expect(screen.queryByTestId('mandi-missing-market')).not.toBeInTheDocument()
  })

  it('asks for the average when all markets is chosen, and shows it', async () => {
    const compare = vi
      .spyOn(mandiApi, 'compare')
      .mockImplementation((_date, market) =>
        Promise.resolve(market === ALL_MARKETS ? { ...comparison, market: null } : comparison),
      )
    renderPage()
    fireEvent.change(await screen.findByTestId('mandi-market'), { target: { value: ALL_MARKETS } })
    await waitFor(() => expect(compare).toHaveBeenLastCalledWith(null, ALL_MARKETS))
    expect(await screen.findByTestId('mandi-market')).toHaveDisplayValue(
      'All markets (average of 2)',
    )
  })

  it('asks for another market when one is chosen', async () => {
    const compare = vi.spyOn(mandiApi, 'compare').mockResolvedValue(comparison)
    renderPage()
    fireEvent.change(await screen.findByTestId('mandi-market'), {
      target: { value: 'APMC Kolhapur' },
    })
    await waitFor(() => expect(compare).toHaveBeenLastCalledWith(null, 'APMC Kolhapur'))
  })

  it('tells the server the difference between "not chosen" and "all markets"', async () => {
    const get = vi.spyOn(api, 'get').mockResolvedValue(comparison)
    await mandiApi.compare(null, null)
    expect(get).toHaveBeenLastCalledWith('/api/mandi/prices/compare')
    await mandiApi.compare('2026-12-22', ALL_MARKETS)
    expect(get).toHaveBeenLastCalledWith('/api/mandi/prices/compare?date=2026-12-22&market=ALL')
  })

  it.each([
    ['en', 'APMC Pune has no prices on this day, so this shows the average of all markets.'],
    ['mr', 'या दिवशी APMC Pune चे भाव नाहीत, म्हणून सर्व मंड्यांची सरासरी दाखवत आहोत.'],
    ['hi', 'इस दिन APMC Pune के भाव नहीं हैं, इसलिए सभी मंडियों का औसत दिखा रहे हैं।'],
  ])('says so when the nearest mandi is not in the file (%s)', async (lang, text) => {
    await i18n.changeLanguage(lang)
    vi.spyOn(mandiApi, 'compare').mockResolvedValue({
      ...comparison,
      markets: ['APMC Kolhapur', 'APMC Nashik'],
      market: null,
      missingMarket: 'APMC Pune',
    })
    renderPage()
    expect(await screen.findByTestId('mandi-missing-market')).toHaveTextContent(text)
    const select = screen.getByTestId<HTMLSelectElement>('mandi-market')
    expect(select).toHaveValue(ALL_MARKETS)
    expect(select.options).toHaveLength(3) // no "nearest" entry for a mandi without prices
  })

  it('names the mandi shown instead when a chosen one has no prices that day', async () => {
    vi.spyOn(mandiApi, 'compare').mockResolvedValue({ ...comparison, missingMarket: 'APMC Nagpur' })
    renderPage()
    expect(await screen.findByTestId('mandi-missing-market')).toHaveTextContent(
      'APMC Nagpur has no prices on this day, so this shows APMC Pune.',
    )
  })

  it('saves a pasted price file and reloads the comparison', async () => {
    const compare = vi.spyOn(mandiApi, 'compare').mockResolvedValue({ ...comparison, date: null, dates: [], lines: [], unmatched: [] })
    const save = vi.spyOn(mandiApi, 'importCsv').mockResolvedValue({ saved: 3, updated: 1, skippedLines: [], from: '2026-12-22', to: '2026-12-22' })
    renderPage()
    expect(await screen.findByTestId('mandi-empty')).toBeInTheDocument()
    expect(screen.getByTestId('mandi-save')).toBeDisabled()
    fireEvent.change(screen.getByTestId('mandi-csv'), { target: { value: 'Market,Commodity,Modal Price,Price Date' } })
    fireEvent.click(screen.getByTestId('mandi-save'))
    await waitFor(() => expect(save).toHaveBeenCalledWith('Market,Commodity,Modal Price,Price Date'))
    await waitFor(() => expect(compare.mock.calls.length).toBeGreaterThan(1))
  })

  it('works in Marathi', async () => {
    await i18n.changeLanguage('mr')
    vi.spyOn(mandiApi, 'compare').mockResolvedValue(comparison)
    renderPage()
    expect(await screen.findByTestId('mandi-flag-2')).toHaveTextContent('मंडीपेक्षा 10% कमी')
    expect(screen.getByTestId('mandi-2')).toHaveTextContent('कांदा')
  })
})
