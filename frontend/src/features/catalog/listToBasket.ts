/**
 * Phase 4.4: customer shopping list → basket. The backend reads the list with rules only (no AI)
 * and says which vegetable and how much each line means; this file turns that into pack sizes
 * and counts from the public catalog so the customer can review it before adding.
 */
import { useMutation } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { dec, type Decimalish } from '@/lib/money'
import { sortPublicOptions } from './shopHelpers'
import type { PublicUnitOption, PublicVegetable } from './types'

export const LIST_MAX_CHARS = 1500
/** Same cap as the cart's per-line count. */
export const LIST_MAX_COUNT = 20

export interface ListLineDto {
  text: string
  vegetableId: number | null
  quantity: string | number | null
  unit: 'KG' | 'BUNCH' | 'PIECE' | null
  quantityGiven: boolean
  confidence: 'HIGH' | 'MEDIUM' | 'UNMATCHED'
  /** The number and unit as written, for when the customer picks the vegetable. */
  writtenQuantity?: string | number | null
  writtenUnit?: string | null
  /** Nearest vegetables, best first, when the name was not certain. */
  suggestions?: number[]
}

export interface ListResultDto {
  lines: ListLineDto[]
}

export function useReadShoppingList() {
  return useMutation({
    mutationFn: (rawText: string) =>
      api.post<ListResultDto>('/api/customer/list-to-basket', { rawText }),
  })
}

export type PlannedLine =
  | {
      kind: 'ok'
      line: ListLineDto
      veg: PublicVegetable
      option: PublicUnitOption
      count: number
      total: string
      /** amount guessed or partial name match: ask the customer to check */
      check: boolean
      /** fewer packs than asked because of stock */
      limited: boolean
    }
  | { kind: 'unmatched' | 'notSold' | 'outOfStock'; line: ListLineDto; veg?: PublicVegetable }

/** One pack size and how many of them. */
export interface PackPlan {
  option: PublicUnitOption
  count: number
}

/** Picks one pack size and a count for the wanted quantity (in the vegetable's base unit). */
export function planPacks(quantity: Decimalish, options: PublicUnitOption[]): PackPlan | null {
  const priced = sortPublicOptions(options).filter(
    (o) => o.price !== null && o.price !== undefined && dec(o.quantityInBaseUnit).gt(0),
  )
  if (priced.length === 0) return null
  const want = dec(quantity)
  // 1. The biggest pack that makes the amount exactly (1.5 kg → 3 × 500 g).
  for (const option of [...priced].reverse()) {
    const n = want.div(dec(option.quantityInBaseUnit))
    if (n.isInteger() && n.gte(1) && n.lte(LIST_MAX_COUNT)) return { option, count: n.toNumber() }
  }
  // 2. Otherwise the smallest pack, rounded up so the customer gets at least what they asked for.
  const smallest = priced[0]
  const count = Math.min(
    LIST_MAX_COUNT,
    Math.max(1, want.div(dec(smallest.quantityInBaseUnit)).ceil().toNumber()),
  )
  return { option: smallest, count }
}

/** The same packs, but no more than there are in stock; null when there is not even one. */
export function limitToStock(veg: PublicVegetable, { option, count }: PackPlan): PackPlan | null {
  if (veg.availableStock === null || veg.availableStock === undefined) return { option, count }
  const inStock = dec(veg.availableStock).div(dec(option.quantityInBaseUnit)).floor().toNumber()
  return inStock > 0 ? { option, count: Math.min(count, inStock) } : null
}

/** The line as if the customer had written this vegetable's name: they picked it from the suggestions. */
export function withVegetable(line: ListLineDto, veg: PublicVegetable): ListLineDto {
  const written = dec(line.writtenQuantity ?? line.quantity ?? 1)
  const unit = line.writtenUnit ?? 'KG'
  let quantity = written.gt(0) ? written : dec(1)
  let fits = true
  if (veg.baseUnit === 'KG') {
    if (unit === 'G') quantity = quantity.div(1000)
    else fits = unit === 'KG'
  } else {
    // A weight cannot be turned into bunches or pieces.
    if (unit === 'G') {
      quantity = dec(1)
      fits = false
    }
    quantity = quantity.ceil()
  }
  return {
    ...line,
    vegetableId: veg.id,
    quantity: quantity.toString(),
    unit: veg.baseUnit as ListLineDto['unit'],
    quantityGiven: fits,
    confidence: 'HIGH',
  }
}

export function planList(lines: ListLineDto[], catalog: PublicVegetable[]): PlannedLine[] {
  const byId = new Map(catalog.map((v) => [v.id, v]))
  return lines.map((line): PlannedLine => {
    if (line.vegetableId == null || line.quantity == null) return { kind: 'unmatched', line }
    const veg = byId.get(line.vegetableId)
    if (!veg) return { kind: 'notSold', line }
    if (!veg.inStock) return { kind: 'outOfStock', line, veg }
    const plan = planPacks(line.quantity, veg.options)
    if (!plan) return { kind: 'notSold', line, veg }

    const packs = limitToStock(veg, plan)
    if (!packs) return { kind: 'outOfStock', line, veg }
    return {
      kind: 'ok',
      line,
      veg,
      ...packs,
      total: dec(packs.option.price ?? 0)
        .mul(packs.count)
        .toFixed(2),
      check: !line.quantityGiven || line.confidence !== 'HIGH',
      limited: packs.count < plan.count,
    }
  })
}
