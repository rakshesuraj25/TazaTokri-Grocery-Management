import { limitToStock, planPacks, type PackPlan } from '@/features/catalog/listToBasket'
import { isCheaperNow } from '@/features/catalog/shopHelpers'
import type { PublicVegetable } from '@/features/catalog/types'
import { vegetableSlug } from '@/features/catalog/vegetableImages'
import { todayIST } from '@/lib/dates'
import { dec, sumMoney } from '@/lib/money'
import { matchesVegetableSearch } from '@/utils/vegetable-search'
import { DISHES, type Dish, type DishPart } from './dishes'

/** The amounts in the list are for a family of this size. */
const FAMILY = 4
/** So many dishes stand on the shelf. */
const ON_SHELF = 8

/** Today's vegetables by the name of their photo. */
export type VegetablesBySlug = ReadonlyMap<string, PublicVegetable>

export const bySlug = (catalog: PublicVegetable[]): VegetablesBySlug =>
  new Map(catalog.map((veg) => [vegetableSlug(veg.nameEn), veg]))

export interface DishLine {
  slug: string
  veg: PublicVegetable
  /** What most kitchens have already. */
  small: boolean
  /** The packs to buy; null when it is sold out. */
  packs: PackPlan | null
  total: string
}

/** The packs of a vegetable that make this amount: as few as possible, and never less than what is needed. */
function packsFor(veg: PublicVegetable, amount: number): PackPlan | null {
  if (!veg.inStock) return null
  const enough = planPacks(amount, veg.options)
  // 2 packs of 250 g are one of 500 g.
  const fewest =
    enough && planPacks(dec(enough.option.quantityInBaseUnit).mul(enough.count), veg.options)
  return fewest && limitToStock(veg, fewest)
}

/** What to buy for a dish. A vegetable that the shop does not sell now is left out. */
export function planDish(dish: Dish, people: number, vegetables: VegetablesBySlug): DishLine[] {
  const line = ([slug, kilos, pieces]: DishPart, small: boolean): DishLine[] => {
    const veg = vegetables.get(slug)
    if (!veg) return []
    const amount = ((veg.baseUnit === 'KG' ? kilos : pieces) * people) / FAMILY
    const packs = packsFor(veg, amount)
    return [
      {
        slug,
        veg,
        small,
        packs,
        total: packs
          ? dec(packs.option.price ?? 0)
              .mul(packs.count)
              .toFixed(2)
          : '0.00',
      },
    ]
  }
  return [
    ...dish.parts.flatMap((part) => line(part, false)),
    ...dish.small.flatMap((part) => line(part, true)),
  ]
}

export const totalOf = (lines: DishLine[]) => sumMoney(lines.map((line) => line.total))

/** Its most important vegetable is there, and most of the others. */
function canCook(dish: Dish, vegetables: VegetablesBySlug): boolean {
  const isMissing = ([slug]: DishPart) => !vegetables.get(slug)?.inStock
  return (
    !isMissing(dish.parts[0]) &&
    dish.parts.filter(isMissing).length <= Math.floor(dish.parts.length / 3)
  )
}

function isInSeason({ months, days }: Dish, today: string): boolean {
  const day = today.slice(5)
  if (days) return day >= days[0] && day <= days[1]
  return !months || months.includes(Number(day.slice(0, 2)))
}

/** Every day another order, the same for everybody on that day. */
function luck(today: string, nth: number): number {
  const day = Date.parse(today) / 86_400_000
  const wave = Math.abs(Math.sin(day * 7.13 + nth * 12.99) * 43758.5453)
  return wave - Math.floor(wave)
}

/**
 * The dishes for today, best first: a festival before all, then a bit more often what belongs to this season or has a
 * vegetable that went down in price. Only what can be cooked with the vegetables in stock.
 */
export function dishesOfTheDay(vegetables: VegetablesBySlug, today = todayIST()): Dish[] {
  return DISHES.map((dish, nth) => {
    const isCheaper = dish.parts.some(([slug]) => {
      const veg = vegetables.get(slug)
      return veg && isCheaperNow(veg)
    })
    const rank =
      luck(today, nth) - (dish.days ? 9 : 0) - (dish.months ? 0.35 : 0) - (isCheaper ? 0.2 : 0)
    return { dish, rank }
  })
    .filter(({ dish }) => isInSeason(dish, today) && canCook(dish, vegetables))
    .sort((a, b) => a.rank - b.rank)
    .slice(0, ON_SHELF)
    .map(({ dish }) => dish)
}

/** Dishes by name, in any of the three languages. Out of season too: somebody asked for it. */
export function findDishes(query: string, vegetables: VegetablesBySlug): Dish[] {
  if (query.trim().length < 3) return []
  return DISHES.filter(
    (dish) =>
      canCook(dish, vegetables) &&
      matchesVegetableSearch({ ...dish, nameEn: `${dish.nameEn} ${dish.words}` }, query),
  ).slice(0, ON_SHELF)
}

/** Dishes in which this vegetable matters. */
export function dishesWith(slug: string, vegetables: VegetablesBySlug, today = todayIST()): Dish[] {
  const place = (dish: Dish) => dish.parts.findIndex(([part]) => part === slug)
  return DISHES.filter(
    (dish) => place(dish) >= 0 && isInSeason(dish, today) && canCook(dish, vegetables),
  )
    .sort((a, b) => place(a) - place(b))
    .slice(0, ON_SHELF)
}

export const dishById = (id: string | null): Dish | undefined =>
  DISHES.find((dish) => dish.id === id)
