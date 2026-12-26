import { useMemo, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { cartItemOf } from '@/features/cart/cartItem'
import { useCartStore } from '@/features/cart/store'
import { MAX_ITEM_COUNT } from '@/lib/businessRules'
import { dec, mulMoney } from '@/lib/money'
import { isCheaperNow, sortPublicOptions } from './shopHelpers'
import type { PublicUnitOption, PublicVegetable } from './types'

const hasValue = (value: string | number | null | undefined) =>
  value !== undefined && value !== null && value !== ''

/** Choosing a size of one vegetable and putting it in the cart: the same rules on its card and in its details. */
export function useBuyVegetable(vegetable: PublicVegetable) {
  const sizes = useMemo(() => sortPublicOptions(vegetable.options), [vegetable.options])
  const lines = useCartStore(
    useShallow((s) => s.items.filter((i) => String(i.vegetableId) === String(vegetable.id))),
  )
  const addItem = useCartStore((s) => s.addItem)
  const updateCount = useCartStore((s) => s.updateCount)

  const usual = sizes.find((o) => o.defaultOption) ?? sizes[0]
  // The size that is in the cart comes first, so that a page opened again shows what was chosen.
  const [unitId, setUnitId] = useState<string | number | undefined>(
    () => lines[0]?.unitId ?? usual?.unitId,
  )
  // Always one of the current sizes, so a refreshed price list keeps the choice.
  const size = sizes.find((o) => String(o.unitId) === String(unitId)) ?? usual

  const stock = hasValue(vegetable.availableStock) ? dec(vegetable.availableStock) : null
  /** All sizes of it in the cart together, in its base unit. */
  const amountInCart = lines.reduce(
    (sum, line) => sum.add(dec(line.quantityInBaseUnit).mul(line.count)),
    dec(0),
  )
  const lineOf = (option: PublicUnitOption) =>
    lines.find((line) => String(line.unitId) === String(option.unitId))
  const inCart = size && lineOf(size)
  const canBuy = vegetable.inStock && hasValue(size?.price)
  const canAdd =
    canBuy &&
    (stock === null || amountInCart.add(dec(size!.quantityInBaseUnit)).lte(stock)) &&
    (inCart?.count ?? 0) < MAX_ITEM_COUNT

  return {
    sizes,
    size,
    chooseSize: (option: PublicUnitOption) => setUnitId(option.unitId),
    /** The cart line of this size, if there is one. */
    lineOf,
    inCart,
    /** In stock, with a price. */
    canBuy,
    canAdd,
    isMoreThanStock: (option: PublicUnitOption) =>
      stock !== null && dec(option.quantityInBaseUnit).gt(stock),
    /** What the chosen size cost a day ago, when that was more. */
    before: isCheaperNow(vegetable)
      ? mulMoney(vegetable.priceBefore!, size?.quantityInBaseUnit ?? 1).toFixed(2)
      : null,
    /** The price of a kilo, where the chosen size is not a kilo itself. */
    kiloPrice:
      vegetable.baseUnit === 'KG' && canBuy && !dec(size!.quantityInBaseUnit).eq(1)
        ? vegetable.pricePerUnit
        : null,
    add: () => {
      if (size && canAdd) addItem(cartItemOf(vegetable, size))
    },
    setCount: (count: number) => {
      if (size) updateCount(String(vegetable.id), String(size.unitId), count)
    },
  }
}

export type BuyVegetable = ReturnType<typeof useBuyVegetable>
