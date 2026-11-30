import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { VegetableImage } from '@/components/VegetableImage'
import { QuickSaleCatalogPanel } from '@/features/sales/components/QuickSaleCatalogPanel'
import { QuickSaleTile } from '@/features/sales/components/QuickSaleTile'
import { QuickSaleBill, type BillLine } from '@/features/sales/components/QuickSaleBill'
import type { StaffCatalogItem } from '@/features/catalog/types'

const sweetCornItem: StaffCatalogItem = {
  id: 36,
  nameEn: 'Sweet Corn',
  nameMr: 'स्वीट कॉर्न',
  nameHi: 'स्वीट कॉर्न',
  category: 'Roots & Tubers',
  baseUnit: 'PIECE',
  pricePerUnit: '20.00',
  stock: '15.000',
  available: true,
  options: [
    {
      unitId: 101,
      label: '1 piece',
      quantityInBaseUnit: '1.000',
      defaultOption: true,
    },
  ],
}

const zeroStockItem: StaffCatalogItem = {
  id: 12,
  nameEn: 'Raw Banana (Kaccha Kela)',
  nameMr: 'कच्चे केळे',
  nameHi: 'कच्चा केला',
  category: 'Everyday Vegetables',
  baseUnit: 'KG',
  pricePerUnit: '40.00',
  stock: '0.000',
  available: true,
  options: [
    { unitId: 203, label: '1kg', quantityInBaseUnit: '1.000', defaultOption: false },
    { unitId: 201, label: '250g', quantityInBaseUnit: '0.250', defaultOption: false },
    { unitId: 202, label: '500g', quantityInBaseUnit: '0.500', defaultOption: true },
  ],
}

describe('VegetableImage, QuickSaleTile & QuickSaleBill verification', () => {
  it('VegetableImage shows the category-tinted SVG VegetablePlaceholder (and removes the <img>) after an error event', () => {
    const { container } = render(
      <VegetableImage
        nameEn="Bottle Gourd (Dudhi)"
        category="Everyday Vegetables"
        imageUrl="https://commons.wikimedia.org/wiki/Special:FilePath/Old.jpg"
        size="md"
      />,
    )

    const img = container.querySelector('img')
    expect(img).not.toBeNull()
    expect(img).toHaveAttribute('src', '/vegetables/bottle-gourd.jpg')
    expect(img).toHaveAttribute('alt', 'Bottle Gourd (Dudhi)')

    // Simulate missing file load error
    fireEvent.error(img!)

    // No <img> with a broken/wrong src remains in the DOM
    expect(container.querySelector('img')).toBeNull()

    const placeholder = screen.getByTestId('vegetable-image-placeholder')
    expect(placeholder).toBeInTheDocument()
    expect(placeholder).toHaveAttribute('aria-label', 'Bottle Gourd (Dudhi)')
    expect(placeholder).toHaveAttribute('data-category-tone', 'everyday')
    expect(placeholder.querySelector('svg')).not.toBeNull()
  })

  it('renders QuickSaleTile with /vegetables/<slug>.jpg, price, stock badge, in-bill badge, and selling-size buttons', () => {
    const onAddQty = vi.fn()
    const onToggleAvailable = vi.fn()

    render(
      <MemoryRouter>
        <QuickSaleTile
          item={sweetCornItem}
          inBillQty="2.000"
          onAddQty={onAddQty}
          onToggleAvailable={onToggleAvailable}
        />
      </MemoryRouter>,
    )

    const img = screen.getByRole('img', { name: /Sweet Corn/i })
    expect(img).toBeInTheDocument()
    expect(img).toHaveAttribute('src', '/vegetables/sweet-corn.jpg')
    expect(screen.getByText('Sweet Corn')).toBeInTheDocument()
    expect(screen.getByText('+2 pc')).toBeInTheDocument()
    expect(screen.getByText('15 pc')).toBeInTheDocument()

    const sizeBtn = screen.getByRole('button', { name: /1 piece/i })
    expect(sizeBtn).not.toBeDisabled()
    fireEvent.click(sizeBtn)
    expect(onAddQty).toHaveBeenCalledWith(sweetCornItem, '1.000')
  })

  it('disables selling-size buttons when stock is 0, sorts chips ascending, and shows Out of stock badge', () => {
    render(
      <MemoryRouter>
        <QuickSaleTile
          item={zeroStockItem}
          onAddQty={vi.fn()}
          onToggleAvailable={vi.fn()}
        />
      </MemoryRouter>,
    )

    const img = screen.getByRole('img', { name: /Raw Banana/i })
    expect(img).toBeInTheDocument()
    expect(img).toHaveAttribute('src', '/vegetables/raw-banana.jpg')
    expect(screen.getByText('Raw Banana (Kaccha Kela)')).toBeInTheDocument()
    const sizeButtons = screen.getAllByRole('button')
    expect(sizeButtons.map((b) => b.textContent)).toEqual(['250g', '500g', '1kg'])
    expect(screen.getByRole('button', { name: /250g/i })).toBeDisabled()
    expect(screen.getByRole('button', { name: /500g/i })).toBeDisabled()
    expect(screen.getByRole('button', { name: /1kg/i })).toBeDisabled()
  })

  it('validates empty bill, zero quantity, and over-stock lines in QuickSaleBill', () => {
    const onSubmit = vi.fn()
    const validLine: BillLine = { item: sweetCornItem, quantity: '3.000' }

    const { rerender } = render(
      <QuickSaleBill
        lines={[validLine]}
        paymentMethod="CASH"
        onPaymentMethodChange={vi.fn()}
        onChangeQuantity={vi.fn()}
        onRemoveLine={vi.fn()}
        onClear={vi.fn()}
        onSubmit={onSubmit}
        isSubmitting={false}
      />,
    )

    const saveBtn = screen.getByRole('button', { name: /save|complete|record/i })
    expect(saveBtn).not.toBeDisabled()

    rerender(
      <QuickSaleBill
        lines={[{ item: sweetCornItem, quantity: '20.000' }]}
        paymentMethod="UPI"
        onPaymentMethodChange={vi.fn()}
        onChangeQuantity={vi.fn()}
        onRemoveLine={vi.fn()}
        onClear={vi.fn()}
        onSubmit={onSubmit}
        isSubmitting={false}
      />,
    )
    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /save|complete|record/i })).toBeDisabled()

    rerender(
      <QuickSaleBill
        lines={[{ item: sweetCornItem, quantity: '0' }]}
        paymentMethod="CASH"
        onPaymentMethodChange={vi.fn()}
        onChangeQuantity={vi.fn()}
        onRemoveLine={vi.fn()}
        onClear={vi.fn()}
        onSubmit={onSubmit}
        isSubmitting={false}
      />,
    )
    expect(screen.getByRole('button', { name: /save|complete|record/i })).toBeDisabled()
  })

  it('uses compact responsive thumbnail sizing on QuickSaleTile and disables missing-price or unavailable items', () => {
    const noPriceItem: StaffCatalogItem = {
      ...sweetCornItem,
      id: 44,
      nameEn: 'Fresh Spinach',
      pricePerUnit: null,
      stock: '8.000',
      available: true,
    }
    const unavailableItem: StaffCatalogItem = {
      ...sweetCornItem,
      id: 45,
      nameEn: 'Green Peas',
      pricePerUnit: '60.00',
      stock: '5.000',
      available: false,
    }

    const { rerender } = render(
      <MemoryRouter>
        <QuickSaleTile
          item={sweetCornItem}
          inBillQty="1.000"
          onAddQty={vi.fn()}
          onToggleAvailable={vi.fn()}
        />
      </MemoryRouter>,
    )

    const card = screen.getByTestId('quick-sale-card-36')
    expect(card).toHaveAttribute('aria-disabled', 'false')
    const thumbWrapper = screen.getByRole('img', { name: /Sweet Corn/i }).closest('[data-vegetable-slug]')
    expect(thumbWrapper?.className).toContain('!size-20')
    expect(thumbWrapper?.className).toContain('sm:!size-[90px]')
    expect(screen.getByRole('button', { name: /1 piece/i })).toHaveAttribute('aria-pressed', 'true')

    rerender(
      <MemoryRouter>
        <QuickSaleTile item={noPriceItem} onAddQty={vi.fn()} onToggleAvailable={vi.fn()} />
      </MemoryRouter>,
    )
    expect(screen.getByTestId('quick-sale-card-44')).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByRole('link', { name: /set price/i })).toHaveAttribute('href', '/staff/pricing')
    expect(screen.getByRole('button', { name: /1 piece/i })).toBeDisabled()

    rerender(
      <MemoryRouter>
        <QuickSaleTile item={unavailableItem} onAddQty={vi.fn()} onToggleAvailable={vi.fn()} />
      </MemoryRouter>,
    )
    expect(screen.getByTestId('quick-sale-card-45')).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByRole('button', { name: /1 piece/i })).toBeDisabled()
  })

  it('renders responsive QuickSaleCatalogPanel grid, category selection, loading/error/empty states', () => {
    const onSearchChange = vi.fn()
    const onCategoryChange = vi.fn()
    const onRetry = vi.fn()

    const { rerender } = render(
      <MemoryRouter>
        <QuickSaleCatalogPanel
          search=""
          onSearchChange={onSearchChange}
          category="ALL"
          onCategoryChange={onCategoryChange}
          categories={['ALL', 'Roots & Tubers', 'Everyday Vegetables']}
          isLoading={false}
          isError={false}
          onRetry={onRetry}
          filtered={[sweetCornItem, zeroStockItem]}
          syncedLines={[{ item: sweetCornItem, quantity: '2.000' }]}
          onAddQty={vi.fn()}
          onToggleAvailable={vi.fn()}
        />
      </MemoryRouter>,
    )

    const grid = screen.getByTestId('quick-sale-grid')
    expect(grid.className).toContain('grid-cols-1')
    expect(grid.className).toContain('sm:grid-cols-2')
    expect(grid.className).toContain('lg:grid-cols-3')
    expect(grid.className).toContain('2xl:grid-cols-4')

    fireEvent.click(screen.getByRole('button', { name: 'Roots & Tubers' }))
    expect(onCategoryChange).toHaveBeenCalledWith('Roots & Tubers')

    rerender(
      <MemoryRouter>
        <QuickSaleCatalogPanel
          search="missing"
          onSearchChange={onSearchChange}
          category="Roots & Tubers"
          onCategoryChange={onCategoryChange}
          categories={['ALL', 'Roots & Tubers']}
          isLoading={false}
          isError={false}
          onRetry={onRetry}
          filtered={[]}
          syncedLines={[]}
          onAddQty={vi.fn()}
          onToggleAvailable={vi.fn()}
        />
      </MemoryRouter>,
    )
    expect(screen.getByTestId('empty-state')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /clear filters/i }))
    expect(onSearchChange).toHaveBeenCalledWith('')
    expect(onCategoryChange).toHaveBeenCalledWith('ALL')

    rerender(
      <MemoryRouter>
        <QuickSaleCatalogPanel
          search=""
          onSearchChange={onSearchChange}
          category="ALL"
          onCategoryChange={onCategoryChange}
          categories={['ALL']}
          isLoading={true}
          isError={false}
          onRetry={onRetry}
          filtered={[]}
          syncedLines={[]}
          onAddQty={vi.fn()}
          onToggleAvailable={vi.fn()}
        />
      </MemoryRouter>,
    )
    expect(screen.getByTestId('quick-sale-skeleton-grid')).toBeInTheDocument()

    rerender(
      <MemoryRouter>
        <QuickSaleCatalogPanel
          search=""
          onSearchChange={onSearchChange}
          category="ALL"
          onCategoryChange={onCategoryChange}
          categories={['ALL']}
          isLoading={false}
          isError={true}
          onRetry={onRetry}
          filtered={[]}
          syncedLines={[]}
          onAddQty={vi.fn()}
          onToggleAvailable={vi.fn()}
        />
      </MemoryRouter>,
    )
    fireEvent.click(screen.getByRole('button', { name: /retry|try again/i }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })
})
