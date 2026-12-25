import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { deliveryApi } from '@/features/delivery/api'
import DeliveryOrdersPage from '@/features/delivery/pages/DeliveryOrdersPage'
import { DashboardGlance, NeedsAttentionPanel } from '@/features/report/components/DashboardGlance'
import type { DeliveryOrder } from '@/features/delivery/types'
import type { BusinessOverviewResponse } from '@/features/report/overviewApi'

function renderWithQuery(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  )
}

const overview = (over: Partial<BusinessOverviewResponse> = {}): BusinessOverviewResponse =>
  ({
    kpis: {
      date: '2026-12-22',
      todaySales: '4500.00',
      yesterdaySales: '4000.00',
      salesChangeAmount: '500.00',
      salesChangePercent: '12.5',
      todayOrders: 9,
      pendingOrders: 3,
      completedOrders: 6,
      cancelledOrders: 0,
      averageOrderValue: '500.00',
    },
    orderStatus: {
      pendingConfirmation: 2,
      confirmed: 1,
      preparing: 0,
      outForDelivery: 0,
      delivered: 6,
      cancelled: 0,
    },
    inventoryAlerts: [
      { vegetableId: 1, name: 'Tomato', unit: 'KG', currentStock: 0, alertType: 'OUT_OF_STOCK', daysRemaining: 0, suggestedPurchaseQty: 5 },
      { vegetableId: 2, name: 'Onion', unit: 'KG', currentStock: 2, alertType: 'LOW_STOCK', daysRemaining: 1, suggestedPurchaseQty: 5 },
    ],
    topSellingToday: [],
    financials: {
      todayCashSales: '3000.00',
      todayDigitalSales: '1500.00',
      codCollected: '800.00',
      codSettledToShop: '300.00',
      codPendingSettlement: '500.00',
      supplierOutstandingPayable: '0',
    },
    moneyReceived: {
      total: '4200.00',
      shopCash: '2500.00',
      shopUpi: '900.00',
      riderCash: '800.00',
      riderUpi: '0',
      online: '0',
      refunded: '0',
    },
    recentActivity: [],
    ...over,
  }) as BusinessOverviewResponse

const order = (id: number, status: DeliveryOrder['deliveryStatus']): DeliveryOrder => ({
  orderId: id,
  deliveryStatus: status,
  deliveryDate: '2026-12-22',
  address: `${id} Sample Lane`,
  pincode: '411026',
  customerName: `Customer ${id}`,
  customerPhone: '9000000000',
  paymentMethod: 'COD',
  amountToCollect: '120.00',
  items: [{ vegetable: 'Tomato', packedQuantity: '1', unit: 'KG' }],
})

beforeEach(() => {
  vi.restoreAllMocks()
})

describe('Owner day at a glance', () => {
  it('shows the 4 key numbers and links each thing that needs attention', () => {
    renderWithQuery(
      <>
        <DashboardGlance data={overview()} />
        <NeedsAttentionPanel data={overview()} />
      </>,
    )
    const glance = screen.getByTestId('dashboard-glance')
    expect(glance).toHaveTextContent('₹4,500.00')
    expect(glance).toHaveTextContent('₹4,200.00')
    expect(glance).toHaveTextContent('₹500.00')

    const list = within(screen.getByTestId('attention-list'))
    expect(list.getByText('Orders to confirm: 2').closest('a')).toHaveAttribute('href', '/staff/orders')
    expect(list.getByText('Orders to pack: 1')).toBeInTheDocument()
    expect(list.getByText('Items out of stock: 1').closest('a')).toHaveAttribute('href', '/staff/stock')
    expect(list.getByText('Items running low: 1')).toBeInTheDocument()
    expect(list.getByText('Collect ₹500.00 cash from riders').closest('a')).toHaveAttribute('href', '/staff/riders')
    expect(list.queryByText(/pay suppliers/)).not.toBeInTheDocument()
  })

  it('says all clear when nothing is waiting', () => {
    renderWithQuery(
      <NeedsAttentionPanel
        data={overview({
          orderStatus: { pendingConfirmation: 0, confirmed: 0, preparing: 0, outForDelivery: 0, delivered: 6, cancelled: 0 },
          inventoryAlerts: [],
          financials: { todayCashSales: '0', todayDigitalSales: '0', codCollected: '0', codSettledToShop: '0', codPendingSettlement: '0', supplierOutstandingPayable: '0' },
        })}
      />,
    )
    expect(screen.getByTestId('attention-clear')).toBeInTheDocument()
  })
})

describe('Rider screen', () => {
  it('opens only the drop in progress and lets the rider open the others', async () => {
    vi.spyOn(deliveryApi, 'listMyOrders').mockResolvedValue([
      order(1, 'ASSIGNED'),
      order(2, 'OUT_FOR_DELIVERY'),
    ])
    vi.spyOn(deliveryApi, 'myDay').mockResolvedValue({
      deliveredToday: 4,
      failedToday: 1,
      cashCollectedToday: '650.00',
      cashToHandOver: '820.50',
    })
    const user = userEvent.setup()
    renderWithQuery(<DeliveryOrdersPage />)

    const active = await screen.findByTestId('delivery-order-card-2')
    const waiting = screen.getByTestId('delivery-order-card-1')
    expect(within(active).getByRole('link', { name: /call/i })).toBeInTheDocument()
    expect(within(waiting).queryByRole('link', { name: /call/i })).not.toBeInTheDocument()
    // The main action stays visible on a folded card.
    expect(within(waiting).getByRole('button', { name: /start/i })).toBeInTheDocument()

    await user.click(screen.getByTestId('delivery-card-toggle-1'))
    expect(within(waiting).getByRole('link', { name: /call/i })).toBeInTheDocument()

    const day = await screen.findByTestId('rider-day-card')
    expect(within(day).getByTestId('rider-hand-over')).toHaveTextContent('₹820.50')
    expect(day).toHaveTextContent('Delivered today: 4 · Not delivered: 1')
  })

  it('hides the day card if the server cannot give the summary', async () => {
    vi.spyOn(deliveryApi, 'listMyOrders').mockResolvedValue([order(1, 'ASSIGNED')])
    vi.spyOn(deliveryApi, 'myDay').mockRejectedValue(new Error('404'))
    renderWithQuery(<DeliveryOrdersPage />)
    await screen.findByTestId('delivery-order-card-1')
    expect(screen.queryByTestId('rider-day-card')).not.toBeInTheDocument()
    expect(screen.queryByTestId('delivery-card-toggle-1')).not.toBeInTheDocument()
  })
})
