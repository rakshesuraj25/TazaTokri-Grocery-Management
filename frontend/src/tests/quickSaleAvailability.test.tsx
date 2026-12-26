import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { MemoryRouter } from 'react-router-dom'
import { QuickSaleBill } from '@/features/sales/components/QuickSaleBill'
import { QuickSaleCatalogPanel } from '@/features/sales/components/QuickSaleCatalogPanel'
import { QuickSaleTile } from '@/features/sales/components/QuickSaleTile'
import { canSellItem } from '@/features/sales/quickSaleHelpers'
import { useQuickSaleController } from '@/features/sales/useQuickSaleController'
import { useAuthStore } from '@/features/auth/store'
import { catalogApi } from '@/features/catalog/api'
import type { StaffCatalogItem } from '@/features/catalog/types'
import i18n from '@/i18n'
import { server } from '@/mocks/server'

const onion: StaffCatalogItem = {
  id: 1,
  nameEn: 'Onion',
  category: 'Everyday Vegetables',
  baseUnit: 'KG',
  pricePerUnit: '40.00',
  stock: '10.000',
  available: true,
  options: [{ unitId: 11, label: '1kg', quantityInBaseUnit: '1.000', defaultOption: true }],
}
const unavailable = { ...onion, available: false }

beforeEach(async () => {
  await i18n.changeLanguage('en')
})

describe('canSellItem', () => {
  it.each([
    ['priced, stocked and available', onion, true],
    ['unavailable', unavailable, false],
    ['no price', { ...onion, pricePerUnit: null }, false],
    ['zero price', { ...onion, pricePerUnit: '0.00' }, false],
    ['no stock', { ...onion, stock: '0.000' }, false],
  ])('%s', (_name, item, expected) => {
    expect(canSellItem(item)).toBe(expected)
  })
})

describe('Quick Sale card', () => {
  it('has no availability switch but still shows the unavailable badge', () => {
    const onAddQty = vi.fn()
    render(
      <MemoryRouter>
        <QuickSaleTile item={unavailable} onAddQty={onAddQty} />
      </MemoryRouter>,
    )
    expect(screen.queryByRole('switch')).not.toBeInTheDocument()
    expect(screen.getByText('Unavailable')).toBeInTheDocument()
    fireEvent.click(screen.getByText('Onion'))
    expect(onAddQty).not.toHaveBeenCalled()
  })
})

describe('a vegetable without a price', () => {
  it.each([
    ['OWNER', 1],
    ['STAFF', 0],
  ] as const)('gives %s a way to set it only when they may', (role, links) => {
    useAuthStore.getState().setUser({ userId: 1, roles: [role] })
    render(
      <MemoryRouter>
        <QuickSaleTile item={{ ...onion, pricePerUnit: null }} onAddQty={vi.fn()} />
      </MemoryRouter>,
    )
    expect(screen.queryAllByRole('link', { name: /set price/i })).toHaveLength(links)
    useAuthStore.getState().logout()
  })

  it('that was never sold here stays off the counter until somebody searches for it', async () => {
    const amla = { ...onion, id: 2, nameEn: 'Amla', pricePerUnit: null, stock: '0.000' }
    vi.spyOn(catalogApi, 'listStaffCatalog').mockResolvedValue([onion, amla])
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const { result } = renderHook(() => useQuickSaleController(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>
          <MemoryRouter>{children}</MemoryRouter>
        </QueryClientProvider>
      ),
    })
    const names = () => result.current.filtered.map((item) => item.nameEn)
    await waitFor(() => expect(names()).toEqual(['Onion']))
    act(() => result.current.setSearch('amla'))
    expect(names()).toEqual(['Amla'])
    vi.restoreAllMocks()
  })
})

describe('Enter key in Quick Sale search', () => {
  it.each([
    ['adds an available vegetable', onion, 1],
    ['ignores an unavailable vegetable', unavailable, 0],
  ])('%s', (_name, item, calls) => {
    const onAddQty = vi.fn()
    render(
      <MemoryRouter>
        <QuickSaleCatalogPanel
          search="onion"
          onSearchChange={vi.fn()}
          category="ALL"
          onCategoryChange={vi.fn()}
          categories={['ALL']}
          isLoading={false}
          isError={false}
          onRetry={vi.fn()}
          filtered={[item]}
          syncedLines={[]}
          onAddQty={onAddQty}
        />
      </MemoryRouter>,
    )
    fireEvent.keyDown(screen.getByRole('searchbox'), { key: 'Enter' })
    expect(onAddQty).toHaveBeenCalledTimes(calls)
  })
})

describe('Quick Sale bill', () => {
  it.each([
    ['en', 'Unavailable today. Remove it to save the sale.'],
    ['mr', 'आज उपलब्ध नाही. विक्री नोंदवण्यासाठी ही भाजी काढा.'],
    ['hi', 'आज उपलब्ध नहीं है। बिक्री दर्ज करने के लिए यह सब्ज़ी हटाएँ।'],
  ])('blocks saving until the unavailable line is removed (%s)', async (lang, message) => {
    await i18n.changeLanguage(lang)
    const bill = (items: StaffCatalogItem[]) => (
      <QuickSaleBill
        lines={items.map((item) => ({ item, quantity: '1.000' }))}
        paymentMethod="CASH"
        onPaymentMethodChange={vi.fn()}
        onChangeQuantity={vi.fn()}
        onRemoveLine={vi.fn()}
        onClear={vi.fn()}
        onSubmit={vi.fn()}
        isSubmitting={false}
      />
    )
    const potato = { ...onion, id: 2, nameEn: 'Potato' }
    const { rerender } = render(bill([unavailable, potato]))
    expect(screen.getByText(message)).toBeInTheDocument()
    expect(screen.getByTestId('quick-sale-submit')).toBeDisabled()

    rerender(bill([potato]))
    expect(screen.queryByText(message)).not.toBeInTheDocument()
    expect(screen.getByTestId('quick-sale-submit')).toBeEnabled()
  })
})

it('reloads the vegetable list when the server refuses the sale, so the bill marks the line', async () => {
  let available = true
  let saleRequests = 0
  server.use(
    http.get('*/api/staff/catalog', () => HttpResponse.json([{ ...onion, available }])),
    http.post('*/api/sales', () => {
      saleRequests += 1
      return HttpResponse.json({ message: 'Onion is not available today' }, { status: 400 })
    }),
  )
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const { result } = renderHook(() => useQuickSaleController(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  })
  await waitFor(() => expect(result.current.catalog.data).toHaveLength(1))
  act(() => result.current.handleAddQty(result.current.catalog.data![0], '1.000'))

  available = false // switched off on another device
  act(() => result.current.handleSubmit())
  await waitFor(() => expect(result.current.syncedLines[0].item.available).toBe(false))
  await waitFor(() => expect(result.current.isSubmitting).toBe(false))

  act(() => result.current.handleSubmit())
  expect(result.current.isSubmitting).toBe(false)
  expect(saleRequests).toBe(1)
})
