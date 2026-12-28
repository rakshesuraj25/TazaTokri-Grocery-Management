import { dec } from '@/lib/money'
import {
  filterVegetablesBySearch,
  matchesVegetableSearch,
  normalizeSearchText,
} from '@/utils/vegetable-search'
import type { PublicUnitOption, PublicVegetable } from './types'

export { filterVegetablesBySearch, matchesVegetableSearch, normalizeSearchText }

export function sortPublicOptions(options: PublicUnitOption[]): PublicUnitOption[] {
  return [...options].sort((a, b) =>
    dec(a.quantityInBaseUnit).cmp(dec(b.quantityInBaseUnit)),
  )
}

/** Went down in price since yesterday, and can be bought. */
export function isCheaperNow(veg: PublicVegetable): boolean {
  return veg.inStock && veg.priceBefore != null
}

/** By how much it went down, in whole percent, rounded down: never more than it is. */
export function cheaperPercent(veg: PublicVegetable): number {
  if (!isCheaperNow(veg) || veg.pricePerUnit == null || !dec(veg.priceBefore!).gt(0)) return 0
  const before = dec(veg.priceBefore!)
  return before.minus(veg.pricePerUnit).div(before).times(100).floor().toNumber()
}

export type ShopSortOption = 'name' | 'priceAsc' | 'priceDesc'

/**
 * Client-side sort over loaded catalog items. What can be bought comes first and what is sold out last; unpriced items
 * sort after priced items on price sorts.
 */
export function sortPublicVegetables(
  list: PublicVegetable[],
  sortBy: ShopSortOption,
  getName: (veg: PublicVegetable) => string,
): PublicVegetable[] {
  return [...list].sort((a, b) => {
    if (a.inStock !== b.inStock) return a.inStock ? -1 : 1
    if (sortBy === 'name') return getName(a).localeCompare(getName(b))
    const aHas = a.pricePerUnit !== null && a.pricePerUnit !== undefined && a.pricePerUnit !== ''
    const bHas = b.pricePerUnit !== null && b.pricePerUnit !== undefined && b.pricePerUnit !== ''
    if (!aHas && !bHas) return getName(a).localeCompare(getName(b))
    if (!aHas) return 1
    if (!bHas) return -1
    const cmp = dec(a.pricePerUnit!).cmp(dec(b.pricePerUnit!))
    if (cmp !== 0) return sortBy === 'priceAsc' ? cmp : -cmp
    return getName(a).localeCompare(getName(b))
  })
}

/** One of each kind in turn, so that a row of vegetables stays colourful. */
export function mixKinds<T extends { category: string }>(vegetables: T[]): T[] {
  const perKind = new Map<string, number>()
  return vegetables
    .map((v) => {
      const nth = perKind.get(v.category) ?? 0
      perKind.set(v.category, nth + 1)
      return { v, nth }
    })
    .sort((a, b) => a.nth - b.nth)
    .map(({ v }) => v)
}
