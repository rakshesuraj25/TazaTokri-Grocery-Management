import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import type { StaffCatalogItem } from '@/features/catalog/types'
import type { OrderResponse } from '@/features/orders/types'
import { QuickSaleCatalogPanel } from '@/features/sales/components/QuickSaleCatalogPanel'
import { getRecentItemIds, rememberRecentItem, sortRecentFirst } from '@/features/sales/recentItems'
import { PackingMode } from '@/features/orders/components/PackingMode'
import { WastageDialog } from '@/features/inventory/components/StockModals'

const packMutate = vi.hoisted(() => vi.fn())
vi.mock('@/features/orders/hooks', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/orders/hooks')>()),
  usePackOrder: () => ({ mutate: packMutate, isPending: false }),
}))
vi.mock('@/features/inventory/hooks', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/inventory/hooks')>()),
  useRecordWastage: () => ({ mutate: vi.fn(), isPending: false }),
}))

const veg = (id: number, nameEn: string, stock: number): StaffCatalogItem => ({
  id,
  nameEn,
  category: 'Vegetables',
  baseUnit: 'KG',
  pricePerUnit: 40,
  stock,
  available: true,
  options: [{ unitId: id * 10, label: '1kg', quantityInBaseUnit: 1, price: 40, defaultOption: true }],
}) as unknown as StaffCatalogItem

beforeEach(() => {
  localStorage.clear()
  packMutate.mockReset()
})

describe('Quick Sale list mode', () => {
  it('keeps the newest recent items first and the rest in order', () => {
    rememberRecentItem(3)
    rememberRecentItem(1)
    rememberRecentItem(3)
    expect(getRecentItemIds()).toEqual(['3', '1'])
    const items = [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }]
    expect(sortRecentFirst(items, getRecentItemIds()).map((i) => i.id)).toEqual([3, 1, 2, 4])
  })

  it('switches to one row per vegetable, recent first, and remembers the choice', () => {
    rememberRecentItem(2)
    const onAddQty = vi.fn()
    const items = [veg(1, 'Onion', 50), veg(2, 'Tomato', 1)]
    const props = {
      search: '',
      onSearchChange: vi.fn(),
      category: 'ALL',
      onCategoryChange: vi.fn(),
      categories: ['ALL'],
      isLoading: false,
      isError: false,
      onRetry: vi.fn(),
      filtered: items,
      syncedLines: [],
      onAddQty,
    }
    const { unmount } = render(
      <MemoryRouter>
        <QuickSaleCatalogPanel {...props} />
      </MemoryRouter>,
    )
    expect(screen.getByTestId('quick-sale-grid')).toBeInTheDocument()
    fireEvent.click(screen.getByTestId('quick-sale-view-list'))

    const rows = within(screen.getByTestId('quick-sale-list')).getAllByRole('listitem')
    expect(rows[0]).toHaveAttribute('data-testid', 'quick-sale-row-2')
    expect(rows[0]).toHaveTextContent(/recent/i)
    expect(rows[0]).toHaveTextContent(/Low/) // 1 kg left is low stock

    fireEvent.click(within(rows[1]).getByRole('button', { name: /1\s?kg/i }))
    expect(onAddQty).toHaveBeenCalledWith(items[0], '1')

    unmount()
    render(
      <MemoryRouter>
        <QuickSaleCatalogPanel {...props} />
      </MemoryRouter>,
    )
    expect(screen.getByTestId('quick-sale-list')).toBeInTheDocument()
  })
})

describe('Packing mode', () => {
  const order = (id: number, createdAt: string, status = 'CONFIRMED'): OrderResponse =>
    ({
      id,
      status,
      createdAt,
      dailyToken: `T-${id}`,
      deliveryAddress: 'Lane 1',
      deliveryPincode: '411026',
      items: [
        { vegetableId: 1, vegetableName: 'Onion', quantity: '1.000', baseUnit: 'KG', unitPrice: 40, actualQuantity: null },
        { vegetableId: 2, vegetableName: 'Coriander', quantity: '2', baseUnit: 'BUNCH', unitPrice: 10, actualQuantity: null },
      ],
    }) as unknown as OrderResponse

  it('packs one order at a time only after every item is ticked, then moves on', () => {
    packMutate.mockImplementation((_vars, opts) => opts.onSuccess())
    const orders = [order(8, '2026-12-22T10:00'), order(5, '2026-12-22T09:00'), order(9, 'x', 'PLACED')]
    render(
      <QueryClientProvider client={new QueryClient()}>
        <PackingMode orders={orders} onClose={vi.fn()} />
      </QueryClientProvider>,
    )

    expect(screen.getByText('T-5')).toBeInTheDocument() // oldest confirmed first
    expect(screen.getByText(/Order 1 of 2/)).toBeInTheDocument()
    const next = screen.getByTestId('packing-next')
    expect(next).toBeDisabled()

    fireEvent.click(within(screen.getByTestId('packing-item-1')).getByRole('checkbox'))
    expect(next).toBeDisabled()
    fireEvent.click(within(screen.getByTestId('packing-item-2')).getByRole('checkbox'))
    fireEvent.click(next)

    expect(packMutate).toHaveBeenCalledWith(
      { id: 5, body: { items: [
        { vegetableId: 1, actualQuantity: '1' },
        { vegetableId: 2, actualQuantity: '2' },
      ] } },
      expect.anything(),
    )
    expect(screen.getByText('T-8')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /skip/i }))
    expect(screen.getByText(/All confirmed orders are packed/)).toBeInTheDocument()
  })
})

describe('Quick wastage', () => {
  it('offers one-tap amounts that fit the stock', () => {
    render(<WastageDialog vegetable={veg(1, 'Onion', 1)} onClose={vi.fn()} />)
    const amounts = screen.getByTestId('wastage-quick-amounts')
    const labels = within(amounts).getAllByRole('button').map((b) => b.textContent)
    expect(labels).toHaveLength(3) // 0.25, 0.5, 1 kg; 2 kg is more than the stock
    fireEvent.click(within(amounts).getAllByRole('button')[1])
    expect(screen.getByLabelText(/quantity/i)).toHaveValue(0.5)
  })
})
