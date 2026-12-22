import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import i18n from '@/i18n'
import { api } from '@/lib/api'
import { useCartStore } from '@/features/cart/store'
import { ListToBasketDialog } from '@/features/catalog/components/ListToBasketDialog'
import { planList, planPacks, type ListLineDto } from '@/features/catalog/listToBasket'
import type { PublicVegetable } from '@/features/catalog/types'

const opt = (unitId: number, label: string, qty: string, price: string, def = false) => ({
  unitId, label, quantityInBaseUnit: qty, price, defaultOption: def,
})

const catalog: PublicVegetable[] = [
  { id: 1, nameEn: 'Onion', nameMr: 'कांदा', nameHi: 'प्याज', category: 'Daily', baseUnit: 'KG', pricePerUnit: '40', inStock: true, availableStock: '50',
    options: [opt(11, '250 g', '0.25', '10'), opt(12, '500 g', '0.5', '20', true), opt(13, '1 kg', '1', '40')] },
  { id: 4, nameEn: 'Coriander Leaves', nameMr: 'कोथिंबीर', nameHi: 'हरा धनिया', category: 'Leafy', baseUnit: 'BUNCH', pricePerUnit: '10', inStock: true, availableStock: '3',
    options: [opt(41, '1 bunch', '1', '10', true)] },
  { id: 2, nameEn: 'Tomato', nameMr: 'टोमॅटो', nameHi: 'टमाटर', category: 'Daily', baseUnit: 'KG', pricePerUnit: '30', inStock: false, availableStock: '0',
    options: [opt(21, '500 g', '0.5', '15', true)] },
]

const line = (p: Partial<ListLineDto>): ListLineDto => ({
  text: 'x', vegetableId: null, quantity: null, unit: null, quantityGiven: true, confidence: 'HIGH', ...p,
})

describe('List to cart: pack planning (4.4)', () => {
  it('uses the biggest pack that makes the amount exactly, else rounds up the smallest', () => {
    const onion = catalog[0].options
    expect(planPacks('1.5', onion)).toMatchObject({ option: { unitId: 12 }, count: 3 })
    expect(planPacks('2', onion)).toMatchObject({ option: { unitId: 13 }, count: 2 })
    expect(planPacks('0.25', onion)).toMatchObject({ option: { unitId: 11 }, count: 1 })
    expect(planPacks('0.6', onion)).toMatchObject({ option: { unitId: 11 }, count: 3 })
  })

  it('marks out-of-stock, unknown and guessed lines, and caps at stock', () => {
    const planned = planList(
      [
        line({ text: '2 kg onion', vegetableId: 1, quantity: '2', unit: 'KG' }),
        line({ text: '5 kothimbir', vegetableId: 4, quantity: '5', unit: 'BUNCH' }),
        line({ text: 'tomato', vegetableId: 2, quantity: '1', unit: 'KG', quantityGiven: false }),
        line({ text: 'paneer', confidence: 'UNMATCHED' }),
        line({ text: 'methi', vegetableId: 99, quantity: '1', unit: 'BUNCH' }),
      ],
      catalog,
    )
    expect(planned.map((p) => p.kind)).toEqual(['ok', 'ok', 'outOfStock', 'unmatched', 'notSold'])
    expect(planned[0]).toMatchObject({ count: 2, total: '80.00', check: false, limited: false })
    expect(planned[1]).toMatchObject({ count: 3, limited: true })
  })
})

describe('List to cart dialog (4.4)', () => {
  beforeEach(async () => {
    vi.restoreAllMocks()
    useCartStore.getState().clearCart()
    await i18n.changeLanguage('en')
  })

  function renderDialog() {
    const qc = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
    return render(
      <QueryClientProvider client={qc}>
        <ListToBasketDialog open onOpenChange={() => {}} catalog={catalog} />
      </QueryClientProvider>,
    )
  }

  it('reads the list, lets the customer remove a line, and adds the rest to the cart', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue({
      lines: [
        line({ text: 'दीड किलो कांदा', vegetableId: 1, quantity: '1.5', unit: 'KG' }),
        line({ text: '2 जुडी कोथिंबीर', vegetableId: 4, quantity: '2', unit: 'BUNCH' }),
        line({ text: 'paneer 200 gm', confidence: 'UNMATCHED' }),
      ],
    })
    renderDialog()
    fireEvent.change(screen.getByTestId('list-text'), { target: { value: 'दीड किलो कांदा\n2 जुडी कोथिंबीर\npaneer 200 gm' } })
    fireEvent.click(screen.getByTestId('list-read'))

    const onion = await screen.findByTestId('list-line-1')
    expect(post).toHaveBeenCalledWith('/api/customer/list-to-basket', { rawText: expect.stringContaining('कांदा') })
    expect(onion).toHaveTextContent('500 g × 3')
    expect(onion).toHaveTextContent('₹60')
    expect(within(screen.getByTestId('list-not-added')).getByText(/paneer 200 gm/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Remove Coriander Leaves' }))
    expect(screen.queryByTestId('list-line-4')).not.toBeInTheDocument()
    fireEvent.click(screen.getByTestId('list-add'))

    await waitFor(() => expect(useCartStore.getState().items).toHaveLength(1))
    expect(useCartStore.getState().items[0]).toMatchObject({ vegetableId: '1', unitId: '12', count: 3 })
  })

  it('shows a plain message if the list cannot be read', async () => {
    vi.spyOn(api, 'post').mockRejectedValue(new Error('500'))
    renderDialog()
    fireEvent.change(screen.getByTestId('list-text'), { target: { value: 'onion' } })
    fireEvent.click(screen.getByTestId('list-read'))
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not read the list')
    expect(useCartStore.getState().items).toHaveLength(0)
  })
})
