import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { VegetableCard } from '@/features/catalog/components/VegetableCard'
import { CheckoutAddressStep } from '@/features/orders/components/CheckoutSteps'
import { useCartStore } from '@/features/cart/store'
import type { PublicVegetable } from '@/features/catalog/types'

const tomato = {
  id: 7,
  nameEn: 'Tomato',
  category: 'Vegetables',
  baseUnit: 'KG',
  pricePerUnit: 40,
  inStock: true,
  availableStock: 10,
  options: [
    { unitId: 71, label: '500g', quantityInBaseUnit: 0.5, price: 20, defaultOption: false },
    { unitId: 72, label: '1kg', quantityInBaseUnit: 1, price: 40, defaultOption: true },
  ],
} as unknown as PublicVegetable

beforeEach(() => {
  localStorage.clear()
  useCartStore.setState({ items: [] })
})

describe('Shop list layout', () => {
  it('shows one compact row with sizes, price and the same add / +/- stepper', () => {
    render(<VegetableCard vegetable={tomato} layout="row" />)
    const row = screen.getByTestId('shop-row-7')
    expect(row).toHaveTextContent('Tomato')
    expect(row).toHaveTextContent('₹40')

    fireEvent.click(within(row).getByRole('button', { name: /add/i }))
    expect(useCartStore.getState().items).toHaveLength(1)
    fireEvent.click(within(row).getByRole('button', { name: /increase/i }))
    expect(useCartStore.getState().items[0].count).toBe(2)

    fireEvent.click(within(row).getByRole('radio', { name: '500g' }))
    expect(row).toHaveTextContent('₹20')
  })
})

describe('Shorter checkout', () => {
  const addresses = [
    { id: 1, label: 'Home', line1: 'Lane 1', pincode: '411026', defaultAddress: true },
    { id: 2, label: 'Office', line1: 'Road 2', pincode: '411026', defaultAddress: false },
  ] as never

  it('shows only the chosen address until "Change" is tapped', () => {
    const onSelect = vi.fn()
    render(
      <CheckoutAddressStep
        activeStep
        addresses={addresses}
        selectedAddressId="1"
        onSelectAddress={onSelect}
        onAddAddress={vi.fn()}
      />,
    )
    expect(screen.getAllByRole('radio')).toHaveLength(1)
    fireEvent.click(screen.getByTestId('checkout-change-address'))
    expect(screen.getAllByRole('radio')).toHaveLength(2)
    fireEvent.click(screen.getByRole('radio', { name: /office/i }))
    expect(onSelect).toHaveBeenCalledWith('2')
  })
})
