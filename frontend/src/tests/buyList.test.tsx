import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { buyListApi, type BuyList } from '@/features/inventory/buyListApi'
import BuyListPage from '@/features/inventory/pages/BuyListPage'
import NewPurchasePage from '@/features/purchase/pages/NewPurchasePage'
import { purchaseApi } from '@/features/purchase/api'
import { catalogApi } from '@/features/catalog/api'
import { useAuthStore } from '@/features/auth/store'

const list: BuyList = {
  forDate: '2026-12-23',
  coverDays: 1,
  itemCount: 3,
  estimatedTotal: '212.00',
  noHistoryCount: 2,
  groups: [
    {
      supplierId: 1,
      supplierName: 'Ramesh Mandi',
      estimatedTotal: '180.00',
      lines: [
        {
          vegetableId: 10, nameEn: 'Tomato', nameMr: 'टोमॅटो', nameHi: 'टमाटर', unit: 'KG',
          currentStock: '2.2', avgDailyDemand: '8', suggestedQty: '6.0', rate: '20.00',
          rateDate: '2026-12-20', estimatedCost: '120.00', urgent: true,
        },
        {
          vegetableId: 11, nameEn: 'Onion', nameMr: 'कांदा', nameHi: 'प्याज', unit: 'KG',
          currentStock: '1', avgDailyDemand: '3', suggestedQty: '2.0', rate: '30.00',
          rateDate: '2026-12-20', estimatedCost: '60.00', urgent: false,
        },
      ],
    },
    {
      supplierId: null,
      supplierName: null,
      estimatedTotal: '0',
      lines: [
        {
          vegetableId: 12, nameEn: 'Pumpkin', nameMr: null, nameHi: null, unit: 'PIECE',
          currentStock: '0', avgDailyDemand: '0.4', suggestedQty: '1', rate: null,
          rateDate: null, estimatedCost: null, urgent: true,
        },
      ],
    },
  ],
}

const veg = (id: number, nameEn: string) => ({
  id, nameEn, nameMr: null, nameHi: null, baseUnit: 'KG', active: true, available: true,
  categoryId: 1, categoryName: 'Vegetables', currentStock: '0',
})

function renderApp() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/staff/buy-list']}>
        <Routes>
          <Route path="/staff/buy-list" element={<BuyListPage />} />
          <Route path="/staff/purchases/new" element={<NewPurchasePage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe("Tomorrow's buy list (4.1)", () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    useAuthStore.setState({ user: { fullName: 'Owner', phone: '9876543210', roles: ['OWNER'] } })
  })

  it('groups items by supplier, flags urgent ones and changes the days covered', async () => {
    const user = userEvent.setup()
    const get = vi.spyOn(buyListApi, 'get').mockResolvedValue(list)
    renderApp()

    const ramesh = await screen.findByTestId('buy-group-1')
    expect(within(ramesh).getByText('Ramesh Mandi')).toBeInTheDocument()
    expect(within(ramesh).getByText('₹180')).toBeInTheDocument()
    expect(within(screen.getByTestId('buy-line-10')).getByText('Urgent')).toBeInTheDocument()
    expect(within(screen.getByTestId('buy-line-11')).queryByText('Urgent')).not.toBeInTheDocument()
    expect(within(screen.getByTestId('buy-group-none')).getByText('No recent supplier')).toBeInTheDocument()
    expect(within(screen.getByTestId('buy-list-summary')).getByText('₹212')).toBeInTheDocument()
    expect(screen.getByTestId('buy-list-no-history')).toHaveTextContent('2')
    expect(get).toHaveBeenLastCalledWith(1, 0)

    await user.click(screen.getByTestId('buy-cover-2'))
    await waitFor(() => expect(get).toHaveBeenLastCalledWith(2, 0))
  })

  it('"Start purchase" opens the purchase form filled with that supplier and its items', async () => {
    const user = userEvent.setup()
    vi.spyOn(buyListApi, 'get').mockResolvedValue(list)
    vi.spyOn(purchaseApi, 'listSuppliers').mockResolvedValue([
      { id: 1, name: 'Ramesh Mandi', type: 'WHOLESALE_MARKET', active: true },
      { id: 2, name: 'Sunil Farm', type: 'FARMER', active: true },
    ] as never)
    vi.spyOn(catalogApi, 'listVegetables').mockResolvedValue([veg(10, 'Tomato'), veg(11, 'Onion')] as never)
    renderApp()

    await user.click(await screen.findByTestId('buy-start-1'))

    const supplier = (await screen.findByLabelText(/supplier/i)) as HTMLSelectElement
    await screen.findByRole('option', { name: 'Ramesh Mandi' })
    await waitFor(() => expect(supplier.value).toBe('1'))

    await screen.findAllByRole('option', { name: /onion/i })
    const vegSelects = screen.getAllByLabelText(/vegetable/i) as HTMLSelectElement[]
    expect(vegSelects.map((s) => s.value)).toEqual(['10', '11'])
    const qty = screen.getAllByLabelText(/quantity/i) as HTMLInputElement[]
    expect(qty.map((q) => q.value)).toEqual(['6', '2'])
    const rate = screen.getAllByLabelText(/rate/i) as HTMLInputElement[]
    expect(rate.map((r) => r.value)).toEqual(['20.00', '30.00'])
  })
})
