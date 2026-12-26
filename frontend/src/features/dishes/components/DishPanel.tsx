import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Minus, Plus, ShoppingBasket, Users } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { SidePanel, SidePanelBody, SidePanelFooter } from '@/components/SidePanel'
import { VegetableImage } from '@/components/VegetableImage'
import { cartItemOf } from '@/features/cart/cartItem'
import { useCartStore } from '@/features/cart/store'
import { ShareButton } from '@/features/catalog/components/ShareButton'
import { useLast } from '@/hooks/useLast'
import { useVegetableName } from '@/hooks/useVegetableName'
import { translatePackLabel } from '@/lib/i18nFormatters'
import { formatPrice } from '@/lib/money'
import { cn } from '@/lib/utils'
import { planDish, totalOf, type DishLine, type VegetablesBySlug } from '../dishPlan'
import type { Dish } from '../dishes'
import { MOST_PEOPLE, usePeople } from '../people'
import { DishBasket } from './DishBasket'

interface DishPanelProps {
  /** The dish to show; nothing closes the panel. */
  dish: Dish | undefined
  vegetables: VegetablesBySlug
  onClose: () => void
}

/** What a dish needs: for how many people, which vegetables, and one button that puts them in the cart. */
export function DishPanel({ dish, vegetables, onClose }: DishPanelProps) {
  const { name, subtitle } = useVegetableName()
  const shown = useLast(dish)
  return (
    <SidePanel
      open={Boolean(dish)}
      onOpenChange={(open) => !open && onClose()}
      title={shown ? name(shown) : ''}
      subtitle={shown && subtitle(shown)}
      data-testid="dish-panel"
    >
      {shown && (
        <DishContents key={shown.id} dish={shown} vegetables={vegetables} onAdded={onClose} />
      )}
    </SidePanel>
  )
}

const ROUND_BUTTON =
  'border-primary text-primary hover:bg-primary/10 inline-flex size-11 shrink-0 items-center justify-center rounded-full border transition-colors disabled:cursor-not-allowed disabled:opacity-40'

function DishContents({
  dish,
  vegetables,
  onAdded,
}: {
  dish: Dish
  vegetables: VegetablesBySlug
  onAdded: () => void
}) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const people = usePeople((s) => s.people)
  const setPeople = usePeople((s) => s.setPeople)
  /** The cart as it was when the panel opened, so that nothing changes while the panel slides away after adding. */
  const [cart] = useState(() => useCartStore.getState().items)
  const isAdded = useRef(false)
  const addItem = useCartStore((s) => s.addItem)
  /** Only what the customer changed; the rest follows the rule in `isChosen`. */
  const [changed, setChanged] = useState<Record<string, boolean>>({})

  const lines = planDish(dish, people, vegetables)
  const isInCart = ({ veg }: DishLine) => cart.some((i) => i.vegetableId === String(veg.id))
  const isChosen = (line: DishLine) =>
    line.packs !== null && (changed[line.slug] ?? (!line.small && !isInCart(line)))
  const chosen = lines.filter(isChosen)

  const add = () => {
    if (isAdded.current) return
    isAdded.current = true
    for (const { veg, packs } of chosen) {
      if (packs) addItem(cartItemOf(veg, packs.option, packs.count))
    }
    toast.success(t('dishes.added', { dish: name(dish), count: chosen.length }))
    onAdded()
  }

  const list = (small: boolean) => (
    <ul className="space-y-2">
      {lines
        .filter((line) => line.small === small)
        .map((line) => (
          <li key={line.slug}>
            <label
              className={cn(
                'border-border bg-card flex min-h-14 items-center gap-3 rounded-xl border p-2 pr-3 transition-colors',
                line.packs
                  ? 'has-checked:border-primary/60 has-checked:bg-primary/5 cursor-pointer'
                  : 'opacity-60',
              )}
            >
              <input
                type="checkbox"
                checked={isChosen(line)}
                disabled={!line.packs}
                onChange={(e) => setChanged((now) => ({ ...now, [line.slug]: e.target.checked }))}
                className="accent-primary ml-1 size-5 shrink-0"
              />
              <VegetableImage
                nameEn={line.veg.nameEn}
                imageUrl={line.veg.imageUrl}
                category={line.veg.category}
                alt=""
                size="xs"
              />
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 text-sm leading-snug font-semibold break-words">
                  {name(line.veg)}
                </span>
                <span className="text-muted-foreground block text-xs">
                  {line.packs
                    ? `${line.packs.count > 1 ? `${line.packs.count} × ` : ''}${translatePackLabel(line.packs.option.label, t)}`
                    : t('common.outOfStock')}
                  {isInCart(line) && (
                    <span className="text-primary font-semibold"> · {t('shop.inCart')}</span>
                  )}
                </span>
              </span>
              {line.packs && (
                <MoneyDisplay
                  trimZeroPaise
                  value={line.total}
                  className="shrink-0 text-sm font-bold"
                />
              )}
            </label>
          </li>
        ))}
    </ul>
  )

  return (
    <>
      <SidePanelBody>
        <div className="bg-sage relative overflow-hidden rounded-xl">
          <DishBasket slugs={chosen.map((line) => line.slug)} className="mx-auto max-w-72" />
          <ShareButton title={name(dish)} search={`?dish=${dish.id}`} />
        </div>

        <div className="flex items-center justify-between gap-3">
          <span id="dish-people" className="flex items-center gap-2 text-sm font-semibold">
            <Users className="text-primary size-4.5 shrink-0" aria-hidden />
            {t('dishes.people')}
          </span>
          <div role="group" aria-labelledby="dish-people" className="flex items-center gap-2">
            <button
              type="button"
              className={ROUND_BUTTON}
              disabled={people <= 1}
              onClick={() => setPeople(people - 1)}
              aria-label={t('common.decrease')}
            >
              <Minus className="size-4" aria-hidden />
            </button>
            <output className="money-num min-w-7 text-center text-lg font-bold">{people}</output>
            <button
              type="button"
              className={ROUND_BUTTON}
              disabled={people >= MOST_PEOPLE}
              onClick={() => setPeople(people + 1)}
              aria-label={t('common.increase')}
            >
              <Plus className="size-4" aria-hidden />
            </button>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-muted-foreground text-sm">{t('dishes.usualAmounts')}</p>
          {list(false)}
        </div>
        {lines.some((line) => line.small) && (
          <div className="space-y-2">
            <h3 className="text-sm font-semibold">{t('dishes.alsoNeeded')}</h3>
            {list(true)}
          </div>
        )}
      </SidePanelBody>

      <SidePanelFooter>
        <Button size="lg" className="w-full" disabled={chosen.length === 0} onClick={add}>
          <ShoppingBasket aria-hidden />
          {t('dishes.add', {
            count: chosen.length,
            total: formatPrice(totalOf(chosen)),
          })}
        </Button>
      </SidePanelFooter>
    </>
  )
}
