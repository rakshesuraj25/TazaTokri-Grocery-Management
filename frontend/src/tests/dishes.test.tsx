import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render as draw, screen, within } from '@testing-library/react'
import i18n from '@/i18n'
import { useCartStore } from '@/features/cart/store'
import type { PublicVegetable } from '@/features/catalog/types'
import { EXPECTED_VEGETABLE_IMAGES } from '@/features/catalog/vegetableImages'
import { ChefPanel } from '@/features/chef/components/ChefPanel'
import { DishCard } from '@/features/dishes/components/DishCard'
import { HealthyTokri } from '@/features/dishes/components/HealthyTokri'
import {
  bySlug,
  canBePlain,
  dishById,
  dishesFrom,
  dishesOfTheDay,
  dishesWith,
  dishSign,
  findDishes,
  healthyDishes,
  maharashtrianDishes,
  mainParts,
  nextPacks,
  planDish,
  totalOf,
} from '@/features/dishes/dishPlan'
import { DISHES, HEALTHY_KINDS, MAHARASHTRIAN } from '@/features/dishes/dishes'
import { usePeople } from '@/features/dishes/people'
import { SPROUT_SLUGS } from '@/features/dishes/sprouts'

const render = (ui: React.ReactNode) =>
  draw(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>)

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
const CUCUMBER = byWeight(7, 'Cucumber')
const MOONG = byWeight(8, 'Sprouted Moong')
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
  usePeople.setState({ people: 4, portion: 'NORMAL', plain: false })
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
      for (const [slug, kilos, pieces] of [...mainParts(d), ...d.small]) {
        expect(known, d.id).toContain(slug)
        expect(kilos, `${d.id}: ${slug}`).toBeGreaterThan(0)
        expect(Number.isInteger(pieces) && pieces > 0, `${d.id}: ${slug}`).toBe(true)
      }
    }
    expect(known).toEqual(expect.arrayContaining(SPROUT_SLUGS))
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

  it('leaves out onion and garlic for who does not eat them, but never makes onion bhaji without onion', () => {
    const slugs = planDish(dish('palak-paneer'), 4, NOW, true).map((line) => line.slug)
    expect(slugs).toEqual(['spinach', 'tomato', 'green-chilli'])
    expect(canBePlain(dish('palak-paneer'))).toBe(true)
    expect(canBePlain(dish('kanda-bhaji'))).toBe(false)
  })

  it('goes up and down by one small pack, not below one and not above the stock', () => {
    const pack = (veg: PublicVegetable, at: number, count = 1) => ({
      option: veg.options[at],
      count,
    })
    const step = (veg: PublicVegetable, at: number, by: 1 | -1, count = 1) => {
      const next = nextPacks(veg, pack(veg, at, count), by)
      return next && `${next.count} x ${next.option.label}`
    }
    expect(step(ONION, 0, 1)).toBe('1 x 500g')
    expect(step(ONION, 1, -1)).toBe('1 x 250g')
    expect(step(ONION, 0, -1)).toBeNull()
    expect(step(SPINACH, 0, 1)).toBe('2 x 1 bunch')
    expect(step({ ...SPINACH, availableStock: '2' }, 0, 1, 2)).toBeNull()
  })

  it('takes the sprouts too when the shop sells them', () => {
    const today = bySlug([CUCUMBER, TOMATO, ONION, MOONG])
    expect(packs('moong-salad', 4, today)).toMatchObject({ 'sprouted-moong': '1 x 250g' })
    expect(packs('moong-salad', 4, NOW)).not.toHaveProperty('sprouted-moong')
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

  it('puts modak first in the week before Ganesh Chaturthi, whose date moves', () => {
    expect(ids('2027-08-28')[0]).toBe('modak')
    expect(ids('2027-09-04')[0]).toBe('modak')
    expect(ids('2027-08-27')[0]).not.toBe('modak')
    expect(ids('2027-09-05')[0]).not.toBe('modak')
    expect(dishSign(dish('modak'), NOW, '2027-09-04')).toBe('FESTIVAL')
    expect(dishSign(dish('modak'), NOW, '2027-12-01')).toBeNull()
  })

  it('only shows what can be cooked with the vegetables in stock', () => {
    const today = bySlug([ONION, POTATO])
    const shown = dishesOfTheDay(today, '2026-12-27')
    expect(shown.length).toBeGreaterThan(4)
    for (const dish of shown) {
      const missing = dish.parts.filter(([slug]) => !today.has(slug))
      expect(missing, dish.id).not.toContain(dish.parts[0])
      expect(missing.length, dish.id).toBeLessThanOrEqual(dish.parts.length / 3)
    }
    expect(ids('2026-12-27', bySlug([]))).toEqual([])
  })

  it('leaves salads and soups to the healthy shelf, which starts with one of every kind', () => {
    const kinds = (list: typeof DISHES) => list.map((d) => d.kind as string)
    const days = Array.from({ length: 28 }, (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`)
    const usual = new Set(days.flatMap((day) => kinds(dishesOfTheDay(all, day))))
    expect(
      [...usual].filter((kind) => (HEALTHY_KINDS as readonly string[]).includes(kind)),
    ).toEqual([])

    const healthy = healthyDishes(all, '2026-12-27')
    expect(kinds(healthy).slice(0, HEALTHY_KINDS.length)).toEqual([...HEALTHY_KINDS])
    expect(healthy).toEqual(healthyDishes(all, '2026-12-27'))
    expect(healthy).not.toEqual(healthyDishes(all, '2026-12-28'))
  })

  it('says why somebody may want a dish just now', () => {
    const cheaper = bySlug([{ ...POTATO, priceBefore: '50.00' }, ONION])
    expect(dishSign(dish('bhogi'), NOW)).toBe('FESTIVAL')
    expect(dishSign(dish('batata-bhaji'), cheaper)).toBe('CHEAPER')
    expect(dishSign(dish('gajar-halwa'), NOW)).toBe('SEASON')
    expect(dishSign(dish('batata-bhaji'), NOW)).toBeNull()
  })
})

describe('the famous dishes of Maharashtra', () => {
  it('are dishes of ours, each one once', () => {
    expect(MAHARASHTRIAN.filter((id) => !dishById(id))).toEqual([])
    expect(new Set(MAHARASHTRIAN).size).toBe(MAHARASHTRIAN.length)
    expect(MAHARASHTRIAN.length).toBeGreaterThanOrEqual(50)
  })

  it('come with the most famous first, and only what can be cooked today', () => {
    const today = bySlug([ONION, POTATO])
    expect(maharashtrianDishes(today, '2026-12-27').map((d) => d.id)).toEqual([
      'pohe',
      'misal-pav',
      'pithla',
      'zunka',
      'thalipeeth',
      'sabudana-khichdi',
      'sabudana-vada',
      'batata-vada',
      'batata-bhaji',
      'mixed-usal',
      'moong-dhirde',
    ])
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
    expect(found).toEqual(['palak-paneer', 'dal-palak', 'palak-soup', 'takatla-palak'])
  })

  it('knows what can be cooked from the cart, best where the cart has everything', () => {
    const found = dishesFrom(['spinach', 'tomato'], NOW, '2026-12-27').map((d) => d.id)
    expect(found[0]).toBe('dal-palak')
    expect(found).toContain('palak-paneer')
    expect(found).not.toContain('batata-bhaji')
    expect(dishesFrom([], NOW)).toEqual([])
  })
})

describe('the card of a dish', () => {
  const onOpen = vi.fn()
  const show = (id: string, vegetables = NOW) =>
    render(<DishCard dish={dish(id)} vegetables={vegetables} onOpen={onOpen} />)

  it('shows the cooked dish, its price, and its vegetables hopping into it', () => {
    show('pohe')
    const card = screen.getByTestId('dish-pohe')
    expect(within(card).getByTestId('dish-photo')).toHaveAttribute('src', '/dishes/small/pohe.webp')
    expect(within(card).getByTestId('steam')).toBeInTheDocument()
    const hopping = [...within(card).getByTestId('dish-vegetables').querySelectorAll('img')]
    expect(hopping.map((img) => img.getAttribute('src'))).toEqual([
      '/friends/onion.webp',
      '/friends/potato.webp',
    ])
    expect(card).toHaveTextContent('2 vegetables · for 4')
    fireEvent.click(card)
    expect(onOpen).toHaveBeenCalledWith('pohe')
  })

  it('shows our own basket when there is no photo, or it does not load', () => {
    const { unmount } = show('shepu')
    expect(screen.queryByTestId('dish-photo')).toBeNull()
    expect(screen.getByTestId('dish-basket')).toBeInTheDocument()
    unmount()

    show('pohe')
    fireEvent.error(screen.getByTestId('dish-photo'))
    expect(screen.queryByTestId('dish-photo')).toBeNull()
    expect(screen.getByTestId('dish-basket')).toBeInTheDocument()
  })

  it('has no steam above a salad', () => {
    show('moong-salad', bySlug([CUCUMBER, TOMATO, ONION]))
    expect(screen.queryByTestId('steam')).toBeNull()
  })
})

describe('the window of a dish', () => {
  const open = (id: string, vegetables = NOW) => {
    const calls = { onClose: vi.fn(), onOpenRecipe: vi.fn(), onOpenDish: vi.fn() }
    render(<ChefPanel page="dish" dish={dish(id)} vegetables={vegetables} {...calls} />)
    return { panel: within(screen.getByRole('dialog')), ...calls }
  }
  const inCart = () =>
    useCartStore.getState().items.map((i) => [i.nameEn, i.unitLabel, i.count, i.pricePerUnit])

  it('puts the vegetables in the cart, but not what most kitchens have', () => {
    const { panel, onClose } = open('batata-bhaji')
    expect(panel.getByRole('checkbox', { name: /Potato/ })).toBeChecked()
    expect(panel.queryByRole('checkbox', { name: /Green Chilli/ })).toBeNull()

    fireEvent.click(panel.getByRole('button', { name: 'Add 2 to tokri · ₹30' }))
    expect(inCart()).toEqual([
      ['Potato', '500g', 1, '20.00'],
      ['Onion', '250g', 1, '10.00'],
    ])
    expect(onClose).toHaveBeenCalled()
  })

  it('follows the number of people and how much they eat, and remembers it', () => {
    const { panel } = open('batata-bhaji')
    for (let i = 0; i < 4; i += 1) fireEvent.click(panel.getByRole('button', { name: 'Increase' }))
    expect(panel.getByRole('button', { name: 'Add 2 to tokri · ₹60' })).toBeInTheDocument()
    fireEvent.click(panel.getByRole('button', { name: 'Less' }))
    expect(panel.getByRole('button', { name: 'Add 2 to tokri · ₹50' })).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('tazatokri-people')!).state).toMatchObject({
      people: 8,
      portion: 'LIGHT',
    })
  })

  it('takes more or less of one vegetable, and less than one pack takes it out', () => {
    const { panel } = open('batata-bhaji')
    fireEvent.click(panel.getByRole('button', { name: 'Increase: Onion' }))
    expect(panel.getByRole('button', { name: 'Add 2 to tokri · ₹40' })).toBeInTheDocument()
    fireEvent.click(panel.getByRole('button', { name: 'Decrease: Onion' }))
    fireEvent.click(panel.getByRole('button', { name: 'Decrease: Onion' }))
    expect(panel.getByRole('button', { name: 'Add 1 to tokri · ₹20' })).toBeInTheDocument()
    // It waits with the others, one tap away.
    fireEvent.click(panel.getByRole('button', { name: 'Add Onion, 250g, ₹10' }))
    expect(panel.getByRole('button', { name: 'Add 2 to tokri · ₹30' })).toBeInTheDocument()
  })

  it('forgets what was set by hand when other people come to eat', () => {
    const { panel } = open('batata-bhaji')
    fireEvent.click(panel.getByRole('button', { name: 'Increase: Onion' }))
    fireEvent.click(panel.getByRole('button', { name: 'Increase' }))
    fireEvent.click(panel.getByRole('button', { name: 'Decrease' }))
    expect(panel.getByRole('button', { name: 'Add 2 to tokri · ₹30' })).toBeInTheDocument()
  })

  it('does not take again what is in the cart, unless it is tapped', () => {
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
    expect(panel.getByRole('button', { name: 'Add 1 to tokri · ₹20' })).toBeInTheDocument()
    fireEvent.click(panel.getByRole('button', { name: 'Add Onion, 250g, ₹10 (In your tokri)' }))
    expect(panel.getByRole('button', { name: 'Add 2 to tokri · ₹30' })).toBeInTheDocument()
  })

  it('takes any other vegetable of the shop into the same dish', () => {
    const { panel } = open('batata-bhaji')
    fireEvent.click(panel.getByTestId('more-vegetables'))
    expect(panel.queryByRole('button', { name: /^Add Potato/ })).toBeNull()
    fireEvent.change(panel.getByRole('searchbox'), { target: { value: 'gajar' } })
    expect(panel.queryByRole('button', { name: /^Add Tomato/ })).toBeNull()
    fireEvent.click(panel.getByRole('button', { name: 'Add Carrot, 500g, ₹20' }))
    fireEvent.click(panel.getByRole('button', { name: 'Add 3 to tokri · ₹50' }))
    expect(inCart().map(([name]) => name)).toEqual(['Potato', 'Onion', 'Carrot'])
  })

  it('leaves out onion and garlic with one tap', () => {
    const { panel } = open('batata-bhaji')
    fireEvent.click(panel.getByRole('button', { name: 'No onion or garlic' }))
    expect(panel.getByRole('button', { name: 'Add 1 to tokri · ₹20' })).toBeInTheDocument()
    expect(panel.queryByText('Onion')).toBeNull()
  })

  it('cannot add nothing', () => {
    const { panel } = open('batata-bhaji')
    fireEvent.click(panel.getByRole('checkbox', { name: /Potato/ }))
    fireEvent.click(panel.getByRole('checkbox', { name: /Onion/ }))
    expect(panel.getByRole('button', { name: /^Add 0/ })).toBeDisabled()
  })

  it('leads to the recipe', () => {
    const { panel, onOpenRecipe } = open('batata-bhaji')
    fireEvent.click(panel.getByTestId('chef-cook'))
    expect(onOpenRecipe).toHaveBeenCalledWith('batata-bhaji')
  })

  it('tells how to sprout moong at home when the shop has none', () => {
    const { panel } = open('moong-salad', bySlug([CUCUMBER, TOMATO, ONION]))
    expect(panel.getByText('You also need Sprouted Moong.')).toBeInTheDocument()
  })

  it('sells the sprouts with the salad when the shop has them', () => {
    const { panel } = open('moong-salad', bySlug([CUCUMBER, TOMATO, ONION, MOONG]))
    expect(panel.getByRole('checkbox', { name: /Sprouted Moong/ })).toBeChecked()
    expect(panel.queryByText('You also need Sprouted Moong.')).toBeNull()
  })
})

describe('Healthy Tokri', () => {
  const show = (vegetables: PublicVegetable[]) => {
    const calls = { onOpenDish: vi.fn(), onOpenVegetable: vi.fn() }
    render(<HealthyTokri vegetables={bySlug(vegetables)} {...calls} />)
    return calls
  }
  const bowls = () =>
    screen
      .queryAllByTestId(/^(dish|sprouts)-[a-z0-9-]+$/)
      .map((bowl) => bowl.dataset.testid)
      .filter((id) => id !== 'dish-photo' && id !== 'dish-basket')

  it('has the sprouts of the shop first, then salads, soups and juices', () => {
    const { onOpenDish, onOpenVegetable } = show([...CATALOG, CUCUMBER, MOONG])
    expect(bowls()[0]).toBe('sprouts-8')
    expect(bowls()).toEqual(expect.arrayContaining(['dish-moong-salad', 'dish-palak-soup']))
    fireEvent.click(screen.getByTestId('sprouts-8'))
    expect(onOpenVegetable).toHaveBeenCalledWith(8)
    fireEvent.click(screen.getByTestId('dish-palak-soup'))
    expect(onOpenDish).toHaveBeenCalledWith('palak-soup')
  })

  it('shows one kind when somebody chooses it', () => {
    show([...CATALOG, CUCUMBER, MOONG])
    fireEvent.click(screen.getByTestId('healthy-SOUP'))
    expect(bowls()).toContain('dish-palak-soup')
    expect(bowls()).not.toContain('sprouts-8')
    expect(bowls()).not.toContain('dish-moong-salad')
  })

  it('stays away when nothing for it is in the shop', () => {
    show([POTATO])
    expect(screen.queryByTestId('healthy-tokri')).toBeNull()
  })
})
