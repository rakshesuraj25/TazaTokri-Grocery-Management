import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { cartItemOf } from '@/features/cart/cartItem'
import { useCartStore } from '@/features/cart/store'
import type { PackPlan } from '@/features/catalog/listToBasket'
import { useVegetableName } from '@/hooks/useVegetableName'
import {
  extraLine,
  nextPacks,
  planDish,
  totalOf,
  withPacks,
  type DishLine,
  type VegetablesBySlug,
} from './dishPlan'
import type { Dish } from './dishes'
import { usePeople, useServings } from './people'

/** What somebody takes for a dish: the usual amounts for their family, and everything they change by hand. */
export function useDishBasket(dish: Dish, vegetables: VegetablesBySlug, onCook: () => void) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const servings = useServings()
  const isPlain = usePeople((s) => s.plain)
  /** The cart as it was when the panel opened, so that nothing changes while the panel slides away after adding. */
  const [cart] = useState(() => useCartStore.getState().items)
  const isAdded = useRef(false)
  const addItem = useCartStore((s) => s.addItem)
  /** Only what the customer changed; the rest follows the rule in `isChosen`. */
  const [byHand, setByHand] = useState<Record<string, boolean>>({})
  const [packs, setPacks] = useState<Record<string, PackPlan>>({})
  const [extras, setExtras] = useState<string[]>([])

  // More people eat, or more hungry ones: what was set by hand was meant for the others.
  const [countedFor, setCountedFor] = useState(servings)
  if (countedFor !== servings) {
    setCountedFor(servings)
    setPacks({})
  }

  const planned = planDish(dish, servings, vegetables, isPlain)
  const lines = [
    ...planned,
    ...extras.flatMap((slug): DishLine[] => {
      const veg = vegetables.get(slug)
      return veg && !planned.some((line) => line.slug === slug) ? [extraLine(slug, veg)] : []
    }),
  ].map((line) => {
    const mine = packs[line.slug]
    return mine && line.packs ? withPacks(line, mine) : line
  })

  const isInCart = ({ veg }: DishLine) => cart.some((i) => i.vegetableId === String(veg.id))
  const isChosen = (line: DishLine) =>
    line.packs !== null && (byHand[line.slug] ?? (!line.small && !isInCart(line)))
  const chosen = lines.filter(isChosen)
  const choose = (slug: string, isWanted: boolean) =>
    setByHand((now) => ({ ...now, [slug]: isWanted }))

  return {
    chosen,
    /** What the dish may need too, and what was taken out. */
    others: lines.filter((line) => !isChosen(line)),
    total: totalOf(chosen),
    isInCart,
    choose,
    canChange: (line: DishLine, by: 1 | -1) =>
      by === -1 || (line.packs !== null && nextPacks(line.veg, line.packs, by) !== null),
    /** One pack more or less; less than one pack takes it out. */
    change: ({ slug, veg, packs: now }: DishLine, by: 1 | -1) => {
      const next = now && nextPacks(veg, now, by)
      if (next) setPacks((all) => ({ ...all, [slug]: next }))
      else if (by === -1) choose(slug, false)
    },
    /** A vegetable that does not belong to the dish. */
    addExtra: (slug: string) => {
      setExtras((now) => (now.includes(slug) ? now : [...now, slug]))
      choose(slug, true)
    },
    /** Puts everything that was chosen in the cart, once. */
    addToCart: () => {
      if (isAdded.current) return
      isAdded.current = true
      for (const { veg, packs: now } of chosen) {
        if (now) addItem(cartItemOf(veg, now.option, now.count))
      }
      toast.success(t('dishes.added', { dish: name(dish), count: chosen.length }), {
        action: { label: t('chef.openRecipe'), onClick: onCook },
      })
    },
  }
}

export type DishBasketState = ReturnType<typeof useDishBasket>
