import type { PublicUnitOption, PublicVegetable } from '@/features/catalog/types'
import type { CartItem } from './types'

/** The cart line for so many packs of a vegetable, at today's price. */
export function cartItemOf(veg: PublicVegetable, option: PublicUnitOption, count = 1): CartItem {
  const stock = veg.availableStock
  return {
    vegetableId: String(veg.id),
    unitId: String(option.unitId),
    count,
    nameEn: veg.nameEn,
    nameMr: veg.nameMr ?? undefined,
    nameHi: veg.nameHi ?? undefined,
    unitLabel: option.label,
    pricePerUnit: String(option.price),
    quantityInBaseUnit: String(option.quantityInBaseUnit),
    availableStock:
      stock === undefined || stock === null || stock === '' ? undefined : String(stock),
  }
}
