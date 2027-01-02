import { tapPack } from '@/features/catalog/listBoard'
import { limitToStock, planPacks, type PackPlan } from '@/features/catalog/listToBasket'
import { isCheaperNow, sortPublicOptions } from '@/features/catalog/shopHelpers'
import type { PublicVegetable } from '@/features/catalog/types'
import { vegetableSlug } from '@/features/catalog/vegetableImages'
import { todayIST } from '@/lib/dates'
import { dec, sumMoney } from '@/lib/money'
import { FESTIVE_DAYS } from '@/features/story/festivals'
import { matchesVegetableSearch } from '@/utils/vegetable-search'
import {
  DISHES,
  HEALTHY_KINDS,
  MAHARASHTRIAN,
  type Dish,
  type DishKind,
  type DishPart,
} from './dishes'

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
  const fewest = enough && planPacks(weightOf(enough), veg.options)
  return fewest && limitToStock(veg, fewest)
}

const weightOf = ({ option, count }: PackPlan) => dec(option.quantityInBaseUnit).mul(count)

/** One smallest pack more or less; null when there is no more, or when nothing would be left. */
export function nextPacks(veg: PublicVegetable, packs: PackPlan, by: 1 | -1): PackPlan | null {
  const smallest = sortPublicOptions(veg.options).find((option) => option.price != null)
  if (!smallest) return null
  const now = weightOf(packs)
  const wanted = now.plus(dec(smallest.quantityInBaseUnit).mul(by))
  const next = wanted.gt(0) ? packsFor(veg, wanted.toNumber()) : null
  return next && weightOf(next).cmp(now) === by ? next : null
}

const lineOf = (slug: string, veg: PublicVegetable, small: boolean, packs: PackPlan | null) => ({
  slug,
  veg,
  small,
  packs,
  total: packs ? costOf(packs) : '0.00',
})

export const costOf = ({ option, count }: PackPlan) =>
  dec(option.price ?? 0)
    .mul(count)
    .toFixed(2)

/** What a dish takes of one vegetable, in kilos or in bunches and pieces, for so many usual eaters. */
export const needOf = (
  [, kilos, pieces]: DishPart,
  veg: PublicVegetable | undefined,
  servings: number,
) => ((!veg || veg.baseUnit === 'KG' ? kilos : pieces) * servings) / FAMILY

export const isOnionOrGarlic = ([slug]: DishPart) => /onion|garlic/.test(slug)

/** Onion bhaji without onion is nothing; every other dish can do without. */
export const canBePlain = (dish: Dish) =>
  !dish.parts.every(isOnionOrGarlic) && [...dish.parts, ...dish.small].some(isOnionOrGarlic)

/** The sprouts and vegetables that make the dish, without what most kitchens have already. */
export const mainParts = ({ sprouts, parts }: Dish): readonly DishPart[] =>
  sprouts ? [sprouts, ...parts] : parts

/**
 * What to buy for a dish. `servings` counts usual eaters, so it need not be a whole number. A vegetable that the shop
 * does not sell now is left out.
 */
export function planDish(
  dish: Dish,
  servings: number,
  vegetables: VegetablesBySlug,
  isPlain = false,
): DishLine[] {
  const lines = (parts: readonly DishPart[], small: boolean) =>
    parts.flatMap((part): DishLine[] => {
      const veg = vegetables.get(part[0])
      if (!veg || (isPlain && isOnionOrGarlic(part))) return []
      return [lineOf(part[0], veg, small, packsFor(veg, needOf(part, veg, servings)))]
    })
  return [...lines(mainParts(dish), false), ...lines(dish.small, true)]
}

/** A vegetable that somebody adds to a dish by hand: the usual pack of it. */
export function extraLine(slug: string, veg: PublicVegetable): DishLine {
  const pack = tapPack(veg)
  return lineOf(slug, veg, false, pack && { ...pack, count: 1 })
}

/** The same line with other packs. */
export const withPacks = (line: DishLine, packs: PackPlan): DishLine =>
  lineOf(line.slug, line.veg, line.small, packs)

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

const WEEK_MS = 7 * 86_400_000

/** A dish of the festival that is today or within a week. */
const isForFestival = ({ days, festival }: Dish, today: string) =>
  days !== undefined ||
  FESTIVE_DAYS.some(
    ({ greeting, from, to }) =>
      greeting === festival && today <= to && Date.parse(from) - Date.parse(today) <= WEEK_MS,
  )

/** Why somebody may want this dish just now; the strongest reason only. */
export type DishSign = 'FESTIVAL' | 'CHEAPER' | 'SEASON'

/** The vegetable that the dish is about went down in price. */
function isCheaper(dish: Dish, vegetables: VegetablesBySlug): boolean {
  const veg = vegetables.get(dish.parts[0][0])
  return veg !== undefined && isCheaperNow(veg)
}

export function dishSign(
  dish: Dish,
  vegetables: VegetablesBySlug,
  today = todayIST(),
): DishSign | null {
  if (isForFestival(dish, today)) return 'FESTIVAL'
  if (isCheaper(dish, vegetables)) return 'CHEAPER'
  return dish.months ? 'SEASON' : null
}

const isHealthy = ({ kind }: Dish) => (HEALTHY_KINDS as readonly DishKind[]).includes(kind)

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
    const rank =
      luck(today, nth) -
      (isForFestival(dish, today) ? 9 : 0) -
      (dish.months ? 0.35 : 0) -
      (isCheaper(dish, vegetables) ? 0.2 : 0)
    return { dish, rank }
  })
    .filter(({ dish }) => !isHealthy(dish) && isInSeason(dish, today) && canCook(dish, vegetables))
    .sort((a, b) => a.rank - b.rank)
    .slice(0, ON_SHELF)
    .map(({ dish }) => dish)
}

/** Salads, soups and the like for today: first one of every kind, then the next of every kind. */
export function healthyDishes(vegetables: VegetablesBySlug, today = todayIST()): Dish[] {
  const kinds = HEALTHY_KINDS.map((kind) =>
    dishesOfKinds([kind], vegetables, today)
      .map((dish) => ({ dish, rank: luck(today, DISHES.indexOf(dish)) }))
      .sort((a, b) => a.rank - b.rank),
  )
  const most = Math.max(0, ...kinds.map((kind) => kind.length))
  return Array.from({ length: most }, (_, nth) =>
    kinds.flatMap((kind) => kind[nth]?.dish ?? []),
  ).flat()
}

/** Everything of these kinds that can be cooked today, in the order of the list. */
export const dishesOfKinds = (
  kinds: readonly DishKind[],
  vegetables: VegetablesBySlug,
  today = todayIST(),
): Dish[] =>
  DISHES.filter(
    (dish) => kinds.includes(dish.kind) && isInSeason(dish, today) && canCook(dish, vegetables),
  )

/** The famous dishes of Maharashtra that can be cooked today, the most famous first. */
export const maharashtrianDishes = (vegetables: VegetablesBySlug, today = todayIST()): Dish[] =>
  MAHARASHTRIAN.flatMap((id) => dishById(id) ?? []).filter(
    (dish) => isInSeason(dish, today) && canCook(dish, vegetables),
  )

/** What can be cooked with these vegetables, for example those in the cart: where they make up most of the dish first. */
export function dishesFrom(
  slugs: string[],
  vegetables: VegetablesBySlug,
  today = todayIST(),
): Dish[] {
  const share = (dish: Dish) =>
    dish.parts.filter(([slug]) => slugs.includes(slug)).length / dish.parts.length
  return DISHES.filter(
    (dish) =>
      slugs.includes(dish.parts[0][0]) && isInSeason(dish, today) && canCook(dish, vegetables),
  )
    .sort((a, b) => share(b) - share(a))
    .slice(0, ON_SHELF)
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
