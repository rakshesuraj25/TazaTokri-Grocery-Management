import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import i18n from '@/i18n'
import { reportApi } from '@/features/report/api'
import MissedSalesPage from '@/features/report/pages/MissedSalesPage'
import type { MissedSalesResponse } from '@/features/report/types'
import { addMonths } from '@/lib/dates'

const report: MissedSalesResponse = {
  month: '2026-12',
  from: '2026-12-01',
  to: '2026-12-31',
  availabilityHistoryFrom: '2026-12-05',
  totals: {
    missedAmount: '260.00',
    shortPackedAmount: '60.00',
    notPackedAmount: '60.00',
    shopCancelledAmount: '40.00',
    customerCancelledAmount: '60.00',
    expiredAmount: '40.00',
    packedExtraAmount: '6.00',
    ordersAffected: 5,
    shopCancelledOrders: 1,
    customerCancelledOrders: 1,
    expiredOrders: 1,
    complaints: 2,
    complaintRefunds: '35.00',
  },
  lines: [
    {
      vegetableId: 1, nameEn: 'Methi', nameMr: 'मेथी', nameHi: 'मेथी', baseUnit: 'BUNCH',
      shortPackedQty: '3', shortPackedAmount: '60.00', notPackedQty: '0', notPackedAmount: '0.00',
      shopCancelledQty: '2', shopCancelledAmount: '40.00', customerCancelledQty: '0', customerCancelledAmount: '0.00',
      expiredQty: '1', expiredAmount: '20.00', unavailableDays: 0, ordersAffected: 3, missedAmount: '120.00',
    },
    {
      vegetableId: 4, nameEn: 'Coriander', nameMr: 'कोथिंबीर', nameHi: 'धनिया', baseUnit: 'BUNCH',
      shortPackedQty: '0', shortPackedAmount: '0.00', notPackedQty: '0', notPackedAmount: '0.00',
      shopCancelledQty: '0', shopCancelledAmount: '0.00', customerCancelledQty: '0', customerCancelledAmount: '0.00',
      expiredQty: '0', expiredAmount: '0.00', unavailableDays: 3, ordersAffected: 0, missedAmount: '0.00',
    },
  ],
}

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <MissedSalesPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('Missed sales page (Phase 5.1)', () => {
  beforeEach(async () => {
    vi.restoreAllMocks()
    await i18n.changeLanguage('en')
  })

  it('shows totals, reasons and one row per vegetable', async () => {
    vi.spyOn(reportApi, 'getMissedSales').mockResolvedValue(report)
    renderPage()

    const summary = await screen.findByTestId('missed-summary')
    expect(within(summary).getByText('₹260')).toBeInTheDocument()
    expect(within(summary).getByText('₹35 refunded')).toBeInTheDocument()

    const reasons = screen.getByTestId('missed-reasons')
    expect(within(reasons).getByText('Cancelled by the shop (1 order)')).toBeInTheDocument()
    expect(within(reasons).getByText('+₹6')).toBeInTheDocument()

    const methi = screen.getByTestId('missed-1')
    expect(within(methi).getByText(/3 bunch(es)? packed short/)).toBeInTheDocument()
    expect(within(methi).getByText('In 3 orders')).toBeInTheDocument()
    expect(screen.getByTestId('missed-amount-1')).toHaveTextContent('₹120')

    expect(screen.getByTestId('missed-off-4')).toHaveTextContent('Off for 3 days')
  })

  it('moves between months and cannot go past this month', async () => {
    const spy = vi.spyOn(reportApi, 'getMissedSales').mockResolvedValue(report)
    renderPage()
    await screen.findByTestId('missed-summary')

    const thisMonth = spy.mock.calls[0][0]
    expect(screen.getByTestId('missed-next')).toBeDisabled()

    fireEvent.click(screen.getByTestId('missed-prev'))
    await screen.findByTestId('missed-summary')
    expect(spy).toHaveBeenLastCalledWith(addMonths(thisMonth, -1))
    expect(screen.getByTestId('missed-next')).not.toBeDisabled()
  })

  it('says so when nothing was missed', async () => {
    vi.spyOn(reportApi, 'getMissedSales').mockResolvedValue({
      ...report,
      availabilityHistoryFrom: null,
      totals: { ...report.totals, missedAmount: '0.00', complaints: 0, complaintRefunds: '0.00' },
      lines: [],
    })
    renderPage()
    expect(await screen.findByText('Nothing missed this month')).toBeInTheDocument()
  })

  it('works in Marathi', async () => {
    await i18n.changeLanguage('mr')
    vi.spyOn(reportApi, 'getMissedSales').mockResolvedValue(report)
    renderPage()
    expect(await screen.findByText('मेथी')).toBeInTheDocument()
    expect(screen.getByText('दुकानाने रद्द केले (1 ऑर्डर)')).toBeInTheDocument()
    expect(screen.getByTestId('missed-off-4')).toHaveTextContent('3 दिवस बंद')
  })

  it('month helper wraps across years', () => {
    expect(addMonths('2026-01', -1)).toBe('2025-12')
    expect(addMonths('2026-12', 1)).toBe('2027-01')
  })
})
