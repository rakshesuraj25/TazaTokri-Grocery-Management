import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import i18n from '@/i18n'
import { mandiApi } from '@/features/mandi/api'
import MandiPricesPage from '@/features/mandi/pages/MandiPricesPage'
import type { MandiComparison } from '@/features/mandi/types'

const comparison: MandiComparison = {
  date: '2026-12-22',
  dates: ['2026-12-22', '2026-12-21'],
  markets: ['Pune', 'Vashi'],
  market: null,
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

  it('asks for another market when one is chosen', async () => {
    const compare = vi.spyOn(mandiApi, 'compare').mockResolvedValue(comparison)
    renderPage()
    fireEvent.change(await screen.findByTestId('mandi-market'), { target: { value: 'Vashi' } })
    await waitFor(() => expect(compare).toHaveBeenLastCalledWith(null, 'Vashi'))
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
