import type { TFunction } from 'i18next'
import type { PublicVegetable } from '@/features/catalog/types'
import { needOf } from '@/features/dishes/dishPlan'
import type { DishPart } from '@/features/dishes/dishes'
import { formatQtyWithUnit } from '@/lib/i18nFormatters'
import type { HomeLine } from './types'

/** The recipe book is written for a family of this size. */
const FAMILY = 4
/** Everything that is measured with a spoon or a cup, in teaspoons. */
const TEASPOONS = { tsp: 1, tbsp: 3, cup: 48 } as const
const QUARTERS = ['', '¼', '½', '¾']

/** "1½": nobody fills a spoon more exactly than to a quarter. */
function inQuarters(amount: number): string {
  const quarters = Math.max(1, Math.round(amount * 4))
  return `${Math.floor(quarters / 4) || ''}${QUARTERS[quarters % 4]}`
}

/** What to take of something from the kitchen, for so many usual eaters; null means to taste. */
export function kitchenAmount(
  { amount, unit }: HomeLine,
  servings: number,
  t: TFunction,
): string | null {
  if (amount === null || unit === null) return null
  const needed = (amount * servings) / FAMILY
  const say = (text: string | number, as: string, many: boolean) =>
    `${text}\u00A0${t(`chef.unit.${as}`, { count: many ? 2 : 1 })}`
  if (unit === 'g') return say(Math.max(10, Math.round(needed / 10) * 10), unit, true)
  if (unit === 'piece') return String(Math.ceil(needed))
  if (unit === 'pinch') return say(Math.max(1, Math.round(needed)), unit, needed >= 1.5)

  const spoons = needed * TEASPOONS[unit]
  const cups = spoons / TEASPOONS.cup
  const as =
    cups >= 0.45 || (cups * 4) % 1 === 0 ? 'cup' : spoons >= TEASPOONS.tbsp ? 'tbsp' : 'tsp'
  const count = spoons / TEASPOONS[as]
  return say(inQuarters(count), as, count > 1.1)
}

/** What the dish takes of a vegetable: "375 g", "2 bunches". */
export function vegetableAmount(
  part: DishPart,
  veg: PublicVegetable | undefined,
  servings: number,
  t: TFunction,
): string {
  const need = needOf(part, veg, servings)
  if (veg && veg.baseUnit !== 'KG') return formatQtyWithUnit(Math.ceil(need), veg.baseUnit, t)
  if (need < 1) return formatQtyWithUnit(Math.max(25, Math.round((need * 1000) / 25) * 25), 'g', t)
  return formatQtyWithUnit(need.toFixed(2), 'KG', t)
}

/** The words of a recipe change with the size of the pot, not with every person. The server counts the same way. */
export const potFor = (people: number) => (people <= 2 ? 2 : people <= 5 ? 4 : people <= 8 ? 8 : 12)
