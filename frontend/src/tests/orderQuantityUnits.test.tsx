import { afterEach, describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import i18n from '@/i18n'
import { TooltipProvider } from '@/components/ui/tooltip'
import { StaffOrderCard } from '@/features/orders/components/StaffOrderCard'
import type { OrderItemResponse } from '@/features/orders/types'
import { formatQtyWithUnit } from '@/lib/i18nFormatters'

const NBSP = '\u00A0'

// Staff pack orders from these screens: a bare "1.5" could mean kg, pieces or bunches.

describe('formatQtyWithUnit', () => {
  afterEach(async () => {
    await i18n.changeLanguage('en')
  })

  it('adds the unit in English, Marathi and Hindi', async () => {
    await i18n.changeLanguage('en')
    expect(formatQtyWithUnit('1.500', 'KG', i18n.t)).toBe(`1.5${NBSP}kg`)
    expect(formatQtyWithUnit('6', 'PIECE', i18n.t)).toBe(`6${NBSP}pc`)
    expect(formatQtyWithUnit('2', 'BUNCH', i18n.t)).toBe(`2${NBSP}bunch`)

    await i18n.changeLanguage('mr')
    expect(formatQtyWithUnit('2', 'BUNCH', i18n.t)).toBe(`2${NBSP}जुडी`)

    await i18n.changeLanguage('hi')
    expect(formatQtyWithUnit('2', 'BUNCH', i18n.t)).toBe(`2${NBSP}गड्डी`)
  })

  it('keeps number and unit together when text wraps', () => {
    expect(formatQtyWithUnit('2', 'KG', i18n.t)).not.toContain(' ')
  })

  it('falls back to the bare number when the unit is missing', () => {
    expect(formatQtyWithUnit('1.500', null, i18n.t)).toBe('1.5')
    expect(formatQtyWithUnit('1.500', undefined, i18n.t)).toBe('1.5')
  })
})

describe('StaffOrderCard quantities', () => {
  function item(overrides: Partial<OrderItemResponse>): OrderItemResponse {
    return {
      vegetableId: 1,
      vegetableName: 'Tomato',
      quantity: '1.500',
      unitPrice: '40.00',
      estimatedLineTotal: '60.00',
      actualQuantity: null,
      finalLineTotal: null,
      baseUnit: 'KG',
      ...overrides,
    }
  }

  function renderCard(items: OrderItemResponse[]) {
    const order = {
      id: 101,
      status: 'CONFIRMED',
      paymentMethod: 'COD',
      deliveryDate: '2026-12-18',
      deliveryAddress: 'Kothrud, Pune',
      deliveryPincode: '411038',
      subtotal: '100.00',
      deliveryFee: '0.00',
      estimatedTotal: '100.00',
      finalTotal: null,
      createdAt: '2026-12-18T08:00:00Z',
      items,
    } as unknown as Parameters<typeof StaffOrderCard>[0]['order']
    return render(
      <QueryClientProvider client={new QueryClient()}>
        <TooltipProvider>
          <MemoryRouter>
            <StaffOrderCard
              order={order}
              catalogById={new Map()}
              confirmPending={false}
              onConfirm={() => {}}
              onPack={() => {}}
              onAssign={() => {}}
              onCancel={() => {}}
            />
          </MemoryRouter>
        </TooltipProvider>
      </QueryClientProvider>,
    )
  }

  it('shows each ordered quantity with its unit', async () => {
    await i18n.changeLanguage('en')
    renderCard([
      item({}),
      item({ vegetableId: 2, vegetableName: 'Coriander', quantity: '2', baseUnit: 'BUNCH' }),
    ])
    expect(screen.getByText('1.5 kg')).toBeInTheDocument()
    expect(screen.getByText('2 bunch')).toBeInTheDocument()
  })

  it('shows the unit on both packed and ordered amounts', async () => {
    await i18n.changeLanguage('en')
    renderCard([item({ actualQuantity: '1.620' })])
    expect(screen.getByText('1.62 kg packed (ordered 1.5 kg)')).toBeInTheDocument()
  })
})
