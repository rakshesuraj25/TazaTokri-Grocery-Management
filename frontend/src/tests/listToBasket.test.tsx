import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import i18n from '@/i18n'
import { api } from '@/lib/api'
import { useCartStore } from '@/features/cart/store'
import { ListToBasketDialog } from '@/features/catalog/components/ListToBasketDialog'
import {
  planList,
  planPacks,
  withVegetable,
  type ListLineDto,
} from '@/features/catalog/listToBasket'
import type { PublicVegetable } from '@/features/catalog/types'

const opt = (unitId: number, label: string, qty: string, price: string, def = false) => ({
  unitId,
  label,
  quantityInBaseUnit: qty,
  price,
  defaultOption: def,
})

const catalog: PublicVegetable[] = [
  {
    id: 1,
    nameEn: 'Onion',
    nameMr: 'कांदा',
    nameHi: 'प्याज',
    category: 'Daily',
    baseUnit: 'KG',
    pricePerUnit: '40',
    inStock: true,
    availableStock: '50',
    options: [
      opt(11, '250 g', '0.25', '10'),
      opt(12, '500 g', '0.5', '20', true),
      opt(13, '1 kg', '1', '40'),
    ],
  },
  {
    id: 4,
    nameEn: 'Coriander Leaves',
    nameMr: 'कोथिंबीर',
    nameHi: 'हरा धनिया',
    category: 'Leafy',
    baseUnit: 'BUNCH',
    pricePerUnit: '10',
    inStock: true,
    availableStock: '3',
    options: [opt(41, '1 bunch', '1', '10', true)],
  },
  {
    id: 2,
    nameEn: 'Tomato',
    nameMr: 'टोमॅटो',
    nameHi: 'टमाटर',
    category: 'Daily',
    baseUnit: 'KG',
    pricePerUnit: '30',
    inStock: false,
    availableStock: '0',
    options: [opt(21, '500 g', '0.5', '15', true)],
  },
]

const line = (p: Partial<ListLineDto>): ListLineDto => ({
  text: 'x',
  vegetableId: null,
  quantity: null,
  unit: null,
  quantityGiven: true,
  confidence: 'HIGH',
  ...p,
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

  it('uses the written amount for a vegetable the customer picked', () => {
    const [onion, coriander] = catalog
    const written = (writtenQuantity: string, writtenUnit: string) =>
      line({ confidence: 'UNMATCHED', writtenQuantity, writtenUnit })
    expect(withVegetable(written('500', 'G'), onion)).toMatchObject({
      quantity: '0.5',
      unit: 'KG',
      quantityGiven: true,
    })
    expect(withVegetable(written('2', 'KG'), onion)).toMatchObject({
      quantity: '2',
      quantityGiven: true,
    })
    // 500 g of a bunch: one bunch, and ask the customer to check
    expect(withVegetable(written('500', 'G'), coriander)).toMatchObject({
      quantity: '1',
      unit: 'BUNCH',
      quantityGiven: false,
    })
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
        line({
          text: '1 kg alu kanda',
          confidence: 'UNMATCHED',
          writtenQuantity: '1',
          writtenUnit: 'KG',
          suggestions: [1, 2],
        }),
        line({ text: 'paneer 200 gm', confidence: 'UNMATCHED' }),
      ],
    })
    renderDialog()
    fireEvent.change(screen.getByTestId('list-text'), {
      target: { value: 'दीड किलो कांदा\n2 जुडी कोथिंबीर\npaneer 200 gm' },
    })
    fireEvent.click(screen.getByTestId('list-read'))

    const onion = await screen.findByTestId('list-line-1')
    expect(post).toHaveBeenCalledWith('/api/customer/list-to-basket', {
      rawText: expect.stringContaining('कांदा'),
    })
    expect(onion).toHaveTextContent('500 g × 3')
    expect(onion).toHaveTextContent('₹60')
    expect(
      within(screen.getByTestId('list-unclear')).getByText(/paneer 200 gm/),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Remove Coriander Leaves' }))
    expect(screen.queryByTestId('list-line-4')).not.toBeInTheDocument()
    fireEvent.click(screen.getByTestId('list-add'))

    await waitFor(() => expect(useCartStore.getState().items).toHaveLength(1))
    expect(useCartStore.getState().items[0]).toMatchObject({
      vegetableId: '1',
      unitId: '12',
      count: 3,
    })
  })

  it('offers near vegetables for an unclear word, and every line can be changed with + and −', async () => {
    vi.spyOn(api, 'post').mockResolvedValue({
      lines: [
        line({
          text: '1 kg kaanda',
          confidence: 'UNMATCHED',
          writtenQuantity: '1',
          writtenUnit: 'KG',
          suggestions: [1, 2],
        }),
        line({
          text: 'shepu',
          confidence: 'UNMATCHED',
          writtenQuantity: '2',
          writtenUnit: 'BUNCH',
        }),
        line({ text: 'paneer', confidence: 'UNMATCHED' }),
      ],
    })
    renderDialog()
    fireEvent.change(screen.getByTestId('list-text'), { target: { value: 'x' } })
    fireEvent.click(screen.getByTestId('list-read'))

    const [kanda, shepu, paneer] = await screen.findAllByTestId('list-unclear-line')
    expect(screen.getByTestId('list-add')).toBeDisabled()
    expect(within(kanda).getByRole('button', { name: /Tomato/ })).toBeDisabled() // sold out
    // No near word: choose from the list instead. Only what can be bought is in it.
    const choose = within(shepu).getByRole('combobox', { name: /shepu/ })
    fireEvent.click(within(paneer).getByRole('button', { name: 'Skip' }))
    fireEvent.click(choose)
    expect(screen.queryByRole('option', { name: 'Tomato' })).toBeNull()
    fireEvent.click(screen.getByRole('option', { name: /Coriander/ }))
    fireEvent.click(within(kanda).getByRole('button', { name: /Onion/ }))
    expect(screen.queryByTestId('list-unclear')).toBeNull()

    const onion = screen.getByTestId('list-line-1')
    expect(onion).toHaveTextContent('1 kg × 1')
    fireEvent.click(within(onion).getByRole('button', { name: 'Increase' }))
    expect(onion).toHaveTextContent('₹80')
    const coriander = screen.getByTestId('list-line-4')
    fireEvent.click(within(coriander).getByRole('button', { name: 'Decrease' }))
    expect(coriander).toHaveTextContent('1 bunch × 1')
    fireEvent.click(within(coriander).getByRole('button', { name: 'Decrease' }))
    expect(screen.queryByTestId('list-line-4')).toBeNull()

    fireEvent.click(screen.getByTestId('list-add'))
    await waitFor(() => expect(useCartStore.getState().items).toHaveLength(1))
    expect(useCartStore.getState().items[0]).toMatchObject({
      vegetableId: '1',
      unitId: '13',
      count: 2,
    })
  })

  const text = () => screen.getByTestId<HTMLTextAreaElement>('list-text')
  const type = (value: string, cursor = value.length) => {
    fireEvent.change(text(), { target: { value } })
    text().setSelectionRange(cursor, cursor)
    fireEvent.select(text())
  }
  const tile = (id: number) => screen.getByTestId(`list-tile-${id}`)
  const less = (name: string) => screen.queryByRole('button', { name: `Less ${name}` })

  it('puts a vegetable in the list with a tap on today’s rates, and takes it out again', () => {
    renderDialog()
    expect(tile(1)).toHaveTextContent('₹40/kg')
    expect(screen.queryByTestId('list-tile-2')).toBeNull() // sold out

    fireEvent.click(tile(1))
    fireEvent.click(tile(4))
    fireEvent.click(tile(1))
    expect(text()).toHaveValue('1 kg Onion\n1 bunch Coriander Leaves\n')
    expect(tile(1)).toHaveTextContent('In your list: 1 kg')

    fireEvent.click(less('Onion')!)
    expect(text()).toHaveValue('500 g Onion\n1 bunch Coriander Leaves\n')
    fireEvent.click(less('Onion')!)
    expect(text()).toHaveValue('1 bunch Coriander Leaves\n')
    expect(less('Onion')).toBeNull()
  })

  it('never puts more in the list than there is', () => {
    renderDialog()
    for (let i = 0; i < 5; i++) fireEvent.click(tile(4))
    expect(text()).toHaveValue('3 bunch Coriander Leaves\n')
    expect(tile(4)).toBeDisabled()
  })

  it('shows what fits the word being typed, and a tap finishes that line', () => {
    renderDialog()
    type('1 bunch methi\n2 kg oni\npaneer', '1 bunch methi\n2 kg oni'.length)
    expect(tile(1)).toBeInTheDocument()
    expect(screen.queryByTestId('list-tile-4')).toBeNull()
    fireEvent.click(tile(1))
    expect(text()).toHaveValue('1 bunch methi\n2 kg Onion\npaneer\n')
    // The line is finished, so everything is there again and the next tap adds to it.
    expect(tile(4)).toBeInTheDocument()
    fireEvent.click(tile(1))
    expect(text()).toHaveValue('1 bunch methi\n2.5 kg Onion\npaneer\n')

    type('dragon fruit')
    expect(screen.getByTestId('list-board')).toHaveTextContent('No vegetable with this name')
    fireEvent.click(screen.getByRole('button', { name: /Show all/ }))
    expect(text()).toHaveValue('dragon fruit\n')
    expect(tile(1)).toBeInTheDocument()
  })

  it('writes in the language of the customer', async () => {
    await i18n.changeLanguage('mr')
    renderDialog()
    fireEvent.click(tile(1))
    fireEvent.click(tile(4))
    expect(text()).toHaveValue('500 ग्रॅम कांदा\n1 जुडी कोथिंबीर\n')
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
