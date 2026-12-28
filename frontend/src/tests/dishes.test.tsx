import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import i18n from '@/i18n'
import { useCartStore } from '@/features/cart/store'
import type { PublicVegetable } from '@/features/catalog/types'
import { EXPECTED_VEGETABLE_IMAGES } from '@/features/catalog/vegetableImages'
import { DishPanel } from '@/features/dishes/components/DishPanel'
import { DishPicture } from '@/features/dishes/components/DishPicture'
import {
  bySlug,
  dishById,
  dishesOfTheDay,
  dishesWith,
  findDishes,
  planDish,
  totalOf,
} from '@/features/dishes/dishPlan'
import { DISHES } from '@/features/dishes/dishes'
import { usePeople } from '@/features/dishes/people'

/** Sold by weight in 250 g, 500 g and 1 kg, at 40 rupees a kilo. */
const byWeight = (id: number, nameEn: string, extra: Partial<PublicVegetable> = {}) =>
  ({
    id,
    nameEn,
    category: 'Everyday',
    baseUnit: 'KG',
    pricePerUnit: '40.00',
    inStock: true,
    availableStock: '20',
    options: [
      ['250g', '0.25', '10.00'],
      ['500g', '0.5', '20.00'],
      ['1kg', '1', '40.00'],
    ].map(([label, quantityInBaseUnit, price], i) => ({
      unitId: id * 10 + i,
      label,
      quantityInBaseUnit,
      price,
      defaultOption: i === 1,
    })),
    ...extra,
  }) as PublicVegetable

const byBunch = (id: number, nameEn: string, extra: Partial<PublicVegetable> = {}) =>
  byWeight(id, nameEn, {
    baseUnit: 'BUNCH',
    pricePerUnit: '15.00',
    options: [
      {
        unitId: id * 10,
        label: '1 bunch',
        quantityInBaseUnit: '1',
        price: '15.00',
        defaultOption: true,
      },
    ],
    ...extra,
  })

const ONION = byWeight(1, 'Onion', { nameMr: 'कांदा' })
const POTATO = byWeight(2, 'Potato', { nameMr: 'बटाटा' })
const TOMATO = byWeight(3, 'Tomato')
const SPINACH = byBunch(4, 'Spinach (Palak)')
const CHILLI = byWeight(5, 'Green Chilli')
const CATALOG = [ONION, POTATO, TOMATO, SPINACH, CHILLI, byWeight(6, 'Carrot')]
const NOW = bySlug(CATALOG)

const dish = (id: string) => dishById(id)!
const packs = (id: string, people: number, vegetables = NOW) =>
  Object.fromEntries(
    planDish(dish(id), people, vegetables).map((line) => [
      line.slug,
      line.packs && `${line.packs.count} x ${line.packs.option.label}`,
    ]),
  )

beforeEach(async () => {
  localStorage.clear()
  await i18n.changeLanguage('en')
  useCartStore.getState().clearCart()
  usePeople.setState({ people: 4 })
})

describe('the list of dishes', () => {
  it('has every name in three languages and no dish twice', () => {
    expect(new Set(DISHES.map((d) => d.id)).size).toBe(DISHES.length)
    for (const d of DISHES) {
      expect(d.nameEn, d.id).toMatch(/^[A-Za-z ()]+$/)
      expect(d.nameMr, d.id).toMatch(/^[\u0900-\u097F -]+$/)
      expect(d.nameHi, d.id).toMatch(/^[\u0900-\u097F -]+$/)
    }
  })

  it('only uses vegetables that the shop knows', () => {
    const known = EXPECTED_VEGETABLE_IMAGES.map((image) => image.slug)
    for (const d of DISHES) {
      for (const [slug, kilos, pieces] of [...d.parts, ...d.small]) {
        expect(known, d.id).toContain(slug)
        expect(kilos, `${d.id}: ${slug}`).toBeGreaterThan(0)
        expect(Number.isInteger(pieces) && pieces > 0, `${d.id}: ${slug}`).toBe(true)
      }
    }
  })
})

describe('what to buy for a dish', () => {
  it('takes kilos for what is sold by weight and bunches for the rest', () => {
    expect(packs('palak-paneer', 4)).toMatchObject({
      spinach: '2 x 1 bunch',
      onion: '1 x 250g',
      tomato: '1 x 250g',
    })
  })

  it('grows with the people, in as few packs as possible and never too little', () => {
    expect(packs('batata-bhaji', 2)).toMatchObject({ potato: '1 x 250g', onion: '1 x 250g' })
    expect(packs('batata-bhaji', 8)).toMatchObject({ potato: '1 x 1kg', onion: '1 x 500g' })
    // One and a half bunch does not exist.
    expect(packs('dal-palak', 6)).toMatchObject({ spinach: '2 x 1 bunch' })
  })

  it('leaves out what the shop does not sell, and names what is sold out', () => {
    const today = bySlug([{ ...ONION, inStock: false }, POTATO])
    expect(packs('batata-bhaji', 4, today)).toEqual({ potato: '1 x 500g', onion: null })
  })

  it('never takes more than there is', () => {
    const today = bySlug([{ ...POTATO, availableStock: '0.6' }, ONION])
    expect(packs('batata-bhaji', 8, today).potato).toBeNull()
    const spinach = bySlug([{ ...SPINACH, availableStock: '1' }, TOMATO])
    expect(packs('palak-paneer', 4, spinach).spinach).toBe('1 x 1 bunch')
  })

  it('adds up with today’s prices', () => {
    const lines = planDish(dish('batata-bhaji'), 4, NOW).filter((line) => !line.small)
    expect(totalOf(lines).toFixed(2)).toBe('30.00')
  })
})

describe('the dishes of the day', () => {
  const all = bySlug(
    [...new Set(DISHES.flatMap((d) => d.parts.map(([slug]) => slug)))].map((slug, i) =>
      byWeight(i + 1, slug.replace(/-/g, ' ')),
    ),
  )
  const ids = (today: string, vegetables = all) =>
    dishesOfTheDay(vegetables, today).map((d) => d.id)

  it('stays the same for the whole day and changes from day to day', () => {
    expect(ids('2026-12-27')).toHaveLength(8)
    expect(ids('2026-12-27')).toEqual(ids('2026-12-27'))
    expect(ids('2026-12-27')).not.toEqual(ids('2026-12-28'))
  })

  it('keeps to the season', () => {
    const inMonth = (month: string) =>
      new Set(
        Array.from({ length: 28 }, (_, i) =>
          ids(`2026-${month}-${String(i + 1).padStart(2, '0')}`),
        ).flat(),
      )
    expect(inMonth('12')).toContain('gajar-halwa')
    expect(inMonth('05')).not.toContain('gajar-halwa')
    expect(inMonth('07')).toContain('kanda-bhaji')
    expect(inMonth('12')).not.toContain('kanda-bhaji')
  })

  it('puts the dish of Bhogi first in the week before Sankranti, and only then', () => {
    expect(ids('2027-01-13')[0]).toBe('bhogi')
    expect(ids('2027-01-20')).not.toContain('bhogi')
  })

  it('only shows what can be cooked with the vegetables in stock', () => {
    const today = bySlug([ONION, POTATO])
    expect(new Set(ids('2026-12-27', today))).toEqual(
      new Set(['pohe', 'batata-bhaji', 'batata-vada']),
    )
    expect(ids('2026-12-27', bySlug([]))).toEqual([])
  })
})

describe('finding a dish', () => {
  it.each([
    ['pohe', 'pohe'],
    ['पोहे', 'pohe'],
    ['aloo sabzi', 'batata-bhaji'],
    ['पालक पनीर', 'palak-paneer'],
  ])('finds "%s"', (typed, id) => {
    expect(findDishes(typed, NOW).map((d) => d.id)).toContain(id)
  })

  it('waits for three letters and never offers what cannot be cooked today', () => {
    expect(findDishes('pa', NOW)).toEqual([])
    expect(findDishes('bhendi', NOW)).toEqual([])
  })

  it('tells what to cook with a vegetable, where it matters most first', () => {
    const found = dishesWith('spinach', NOW, '2026-12-27').map((d) => d.id)
    expect(found).toEqual(['palak-paneer', 'dal-palak'])
  })
})

describe('the picture of a dish', () => {
  const slugs = ['onion', 'potato']

  it('is a photo of the cooked dish, with its vegetables passing by', () => {
    render(<DishPicture dish={dish('pohe')} slugs={slugs} />)
    expect(screen.getByTestId('dish-photo')).toHaveAttribute('src', '/dishes/small/pohe.webp')
    const passing = screen.getByTestId('passing-vegetables')
    const seen = [...passing.querySelectorAll('img')].map((img) => img.getAttribute('src'))
    expect(new Set(seen)).toEqual(new Set(['/friends/onion.webp', '/friends/potato.webp']))
  })

  it('is the basket with the vegetables when there is no photo, or it does not load', () => {
    const { unmount } = render(<DishPicture dish={dish('shepu')} slugs={slugs} />)
    expect(screen.queryByTestId('dish-photo')).toBeNull()
    expect(screen.getByTestId('dish-basket')).toBeInTheDocument()
    unmount()

    render(<DishPicture dish={dish('pohe')} slugs={slugs} />)
    fireEvent.error(screen.getByTestId('dish-photo'))
    expect(screen.queryByTestId('dish-photo')).toBeNull()
    expect(screen.getByTestId('dish-basket')).toBeInTheDocument()
  })
})

describe('the panel of a dish', () => {
  const open = (id: string, onClose = vi.fn()) => {
    render(<DishPanel dish={dish(id)} vegetables={NOW} onClose={onClose} />)
    return { panel: within(screen.getByRole('dialog')), onClose }
  }

  it('puts the vegetables in the cart, but not what most kitchens have', () => {
    const { panel, onClose } = open('batata-bhaji')
    expect(panel.getByRole('checkbox', { name: /Potato/ })).toBeChecked()
    expect(panel.getByRole('checkbox', { name: /Green Chilli/ })).not.toBeChecked()

    fireEvent.click(panel.getByRole('button', { name: 'Add 2 to cart · ₹30' }))
    expect(
      useCartStore.getState().items.map((i) => [i.nameEn, i.unitLabel, i.count, i.pricePerUnit]),
    ).toEqual([
      ['Potato', '500g', 1, '20.00'],
      ['Onion', '250g', 1, '10.00'],
    ])
    expect(onClose).toHaveBeenCalled()
  })

  it('follows the number of people and remembers it', () => {
    const { panel } = open('batata-bhaji')
    for (let i = 0; i < 4; i += 1) fireEvent.click(panel.getByRole('button', { name: 'Increase' }))
    expect(panel.getByRole('button', { name: 'Add 2 to cart · ₹60' })).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('tazatokri-people')!).state.people).toBe(8)
  })

  it('does not offer again what is in the cart, unless it is ticked', () => {
    useCartStore.getState().addItem({
      vegetableId: '1',
      unitId: '10',
      count: 1,
      nameEn: 'Onion',
      unitLabel: '250g',
      pricePerUnit: '10.00',
      quantityInBaseUnit: '0.25',
    })
    const { panel } = open('batata-bhaji')
    const onion = panel.getByRole('checkbox', { name: /Onion.*In your cart/ })
    expect(onion).not.toBeChecked()
    expect(panel.getByRole('button', { name: 'Add 1 to cart · ₹20' })).toBeInTheDocument()
    fireEvent.click(onion)
    expect(panel.getByRole('button', { name: 'Add 2 to cart · ₹30' })).toBeInTheDocument()
  })

  it('cannot add nothing', () => {
    const { panel } = open('batata-bhaji')
    fireEvent.click(panel.getByRole('checkbox', { name: /Potato/ }))
    fireEvent.click(panel.getByRole('checkbox', { name: /Onion/ }))
    expect(panel.getByRole('button', { name: /^Add 0/ })).toBeDisabled()
  })
})
