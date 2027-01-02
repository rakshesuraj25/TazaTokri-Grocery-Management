import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import i18n from '@/i18n'
import { useAuthStore } from '@/features/auth/store'
import type { Role } from '@/features/auth/types'
import { catalogApi } from '@/features/catalog/api'
import type { StaffCatalogItem } from '@/features/catalog/types'
import { ordersApi } from '@/features/orders/api'
import { CheckoutMissingStep } from '@/features/orders/components/CheckoutSteps'
import { PackOrderDialog } from '@/features/orders/components/PackOrderDialog'
import { weightsAfterChange } from '@/features/orders/replacements'
import type { OrderResponse } from '@/features/orders/types'
import { shopRulesApi } from '@/features/shop-rules/api'
import { ShopRulesCard } from '@/features/shop-rules/components/ShopRulesCard'
import { stockCountApi, type CountItem } from '@/features/stock-count/api'
import StockCountPage from '@/features/stock-count/pages/StockCountPage'

function show(ui: React.ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  )
}

function loginAs(role: Role) {
  useAuthStore.setState({
    user: { userId: 1, fullName: 'Test', phone: '9000000003', roles: [role] },
    activeRole: role,
    isHydrated: true,
  })
}

// jsdom has none, and the switch measures itself.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}

const TOMATO: CountItem = {
  vegetableId: 1,
  nameEn: 'Tomato (Tamatar)',
  unit: 'KG',
  reason: 'SELLS_A_LOT',
  lastCountedOn: null,
  count: null,
}

const ORDER: OrderResponse = {
  id: 9,
  status: 'CONFIRMED',
  paymentMethod: 'COD',
  deliveryDate: '2026-12-25',
  deliveryAddress: 'Test Lane',
  deliveryPincode: '411026',
  subtotal: '100',
  deliveryFee: '0',
  estimatedTotal: '100',
  finalTotal: null,
  createdAt: '2026-12-25T09:00:00',
  ifUnavailable: 'REPLACE',
  items: [
    {
      vegetableId: 1,
      vegetableName: 'Tomato (Tamatar)',
      quantity: '1.000',
      unitPrice: '40',
      estimatedLineTotal: '40',
      actualQuantity: null,
      finalLineTotal: null,
      baseUnit: 'KG',
    },
    {
      vegetableId: 2,
      vegetableName: 'Onion (Kanda)',
      quantity: '2.000',
      unitPrice: '30',
      estimatedLineTotal: '60',
      actualQuantity: null,
      finalLineTotal: null,
      baseUnit: 'KG',
    },
  ],
}

const REPLACED: OrderResponse = {
  ...ORDER,
  items: [
    { ...ORDER.items[0], estimatedLineTotal: '0' },
    ORDER.items[1],
    {
      vegetableId: 3,
      vegetableName: 'Okra (Bhendi)',
      quantity: '1.000',
      unitPrice: '40',
      estimatedLineTotal: '40',
      actualQuantity: null,
      finalLineTotal: null,
      baseUnit: 'KG',
      replacesVegetableId: 1,
    },
  ],
}

function veg(id: number, nameEn: string, stock: string): StaffCatalogItem {
  return {
    id,
    nameEn,
    category: 'Other',
    baseUnit: 'KG',
    pricePerUnit: '90',
    stock,
    available: true,
    options: [],
  }
}

beforeEach(async () => {
  vi.restoreAllMocks()
  await i18n.changeLanguage('en')
})

describe('daily stock count', () => {
  it("hides the app's number until the count is saved, and staff see no accept buttons", async () => {
    const user = userEvent.setup()
    loginAs('STAFF')
    const saved: CountItem = {
      ...TOMATO,
      count: {
        id: 4,
        appQuantity: '5.000',
        countedQuantity: '4.200',
        difference: '-0.800',
        status: 'WAITING',
        countedAt: '2026-12-25T09:30:00',
      },
    }
    vi.spyOn(stockCountApi, 'today').mockResolvedValueOnce([TOMATO]).mockResolvedValue([saved])
    const count = vi.spyOn(stockCountApi, 'count').mockResolvedValue(saved.count!)
    const waiting = vi.spyOn(stockCountApi, 'waiting')
    show(<StockCountPage />)

    const row = await screen.findByTestId('count-1')
    expect(row).not.toHaveTextContent('app had')
    await user.type(within(row).getByRole('spinbutton'), '4.2')
    await user.click(within(row).getByRole('button', { name: 'Save' }))
    await waitFor(() =>
      expect(count.mock.lastCall?.[0]).toEqual({ vegetableId: 1, counted: '4.2' }),
    )
    expect(await screen.findByText('Waiting for owner')).toBeInTheDocument()
    expect(screen.getByTestId('count-1')).toHaveTextContent('app had 5')
    expect(waiting).not.toHaveBeenCalled()
    expect(screen.queryByTestId('waiting-counts')).not.toBeInTheDocument()
  })

  it('lets the owner accept a difference', async () => {
    const user = userEvent.setup()
    loginAs('OWNER')
    vi.spyOn(stockCountApi, 'today').mockResolvedValue([])
    vi.spyOn(stockCountApi, 'waiting').mockResolvedValue([
      {
        id: 4,
        vegetableId: 1,
        nameEn: 'Tomato (Tamatar)',
        unit: 'KG',
        appQuantity: '5.000',
        countedQuantity: '4.200',
        difference: '-0.800',
        value: '-32.00',
        countedAt: '2026-12-25T09:30:00',
        countedBy: 'Test Staff',
      },
    ])
    const decide = vi.spyOn(stockCountApi, 'decide').mockResolvedValue(undefined)
    show(<StockCountPage />)
    await user.click(await screen.findByRole('button', { name: 'Correct stock' }))
    await waitFor(() => expect(decide.mock.lastCall?.[0]).toEqual({ id: 4, accept: true }))
  })
})

describe('shop rules', () => {
  it('saves the part kept for the counter and refuses a wrong number', async () => {
    const user = userEvent.setup()
    const off = {
      keepKg: '0.000',
      keepBunch: '0.000',
      keepPiece: '0.000',
      useRealWastage: false,
      firstCashLimit: '0.00',
    }
    vi.spyOn(shopRulesApi, 'get').mockResolvedValue(off)
    const save = vi.spyOn(shopRulesApi, 'save').mockResolvedValue({ ...off, keepKg: '2.000' })
    show(<ShopRulesCard />)

    const kg = await screen.findByLabelText('kg')
    await waitFor(() => expect(kg).toHaveValue(0))
    await user.clear(kg)
    await user.type(kg, '-2')
    await user.click(screen.getByRole('button', { name: 'Save rules' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('0 to 999')
    expect(save).not.toHaveBeenCalled()

    await user.clear(kg)
    await user.type(kg, '2')
    await user.click(screen.getByRole('switch'))
    await user.click(screen.getByRole('button', { name: 'Save rules' }))
    await waitFor(() =>
      expect(save.mock.lastCall?.[0]).toEqual({
        keepKg: '2',
        keepBunch: '0',
        keepPiece: '0',
        useRealWastage: true,
        firstCashLimit: '0',
      }),
    )
  })
})

describe('a vegetable that is not there', () => {
  it('asks the customer in all three languages', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    show(<CheckoutMissingStep value={null} onChange={onChange} />)
    expect(screen.getByRole('radio', { name: /Leave it out/ })).toBeChecked()
    await user.click(screen.getByRole('radio', { name: /Send a similar vegetable/ }))
    expect(onChange).toHaveBeenCalledWith('REPLACE')
    await i18n.changeLanguage('mr')
    expect(await screen.findByText('मला फोन करा')).toBeInTheDocument()
    await i18n.changeLanguage('hi')
    expect(await screen.findByText('मुझे फ़ोन करें')).toBeInTheDocument()
  })

  it('replaces while packing: missing item 0, new item weighed, only vegetables in stock offered', async () => {
    const user = userEvent.setup()
    vi.spyOn(catalogApi, 'listStaffCatalog').mockResolvedValue([
      veg(2, 'Onion (Kanda)', '9'),
      veg(3, 'Okra (Bhendi)', '4'),
      veg(4, 'Peas (Matar)', '0'),
    ])
    const replace = vi.spyOn(ordersApi, 'replaceItem').mockResolvedValue(REPLACED)
    const pack = vi.spyOn(ordersApi, 'packOrder').mockResolvedValue(REPLACED)
    show(<PackOrderDialog order={ORDER} onClose={vi.fn()} />)

    expect(screen.getByText('If something is missing: something similar is fine')).toBeVisible()
    await user.click(screen.getAllByRole('button', { name: 'Replace' })[0])
    const select = screen.getByRole('combobox', { name: 'Choose a vegetable' })
    await user.click(select)
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(1))
    await user.click(screen.getByRole('option', { name: /Okra/ }))
    // The form's own button comes first; the second one belongs to the other item.
    await user.click(screen.getAllByRole('button', { name: 'Replace' })[0])
    await waitFor(() =>
      expect(replace.mock.lastCall?.[0]).toEqual({
        id: 9,
        missingId: 1,
        vegetableId: '3',
        quantity: '1',
      }),
    )

    expect(await screen.findByText(/In place of/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Pack' }))
    await waitFor(() =>
      expect(pack.mock.lastCall?.[1].items).toEqual([
        { vegetableId: 1, actualQuantity: '0' },
        { vegetableId: 2, actualQuantity: '2' },
        { vegetableId: 3, actualQuantity: '1' },
      ]),
    )
  })

  it('offers no replacement when the customer did not allow it', () => {
    show(<PackOrderDialog order={{ ...ORDER, ifUnavailable: 'REMOVE' }} onClose={vi.fn()} />)
    expect(screen.queryByRole('button', { name: 'Replace' })).not.toBeInTheDocument()
    expect(screen.getByText('If something is missing: leave it out')).toBeVisible()
  })

  it('keeps weights that were already typed', () => {
    const typed = { '1': '1', '2': '1.85' }
    expect(weightsAfterChange(typed, REPLACED, 1)).toEqual({ '1': '0', '2': '1.85', '3': '1.000' })
    expect(weightsAfterChange({ '1': '0', '2': '1.85', '3': '1' }, ORDER, 1)).toEqual({
      '1': '1.000',
      '2': '1.85',
    })
  })
})
