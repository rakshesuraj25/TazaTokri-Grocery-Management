import { useTranslation } from 'react-i18next'
import { Plus } from 'lucide-react'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { VegetableImage } from '@/components/VegetableImage'
import { useVegetableName } from '@/hooks/useVegetableName'
import { formatPrice } from '@/lib/money'
import { cn } from '@/lib/utils'
import type { DishLine } from '../dishPlan'
import { usePackText } from '../usePackText'

/** Three of these stand beside each other on a phone. */
export const TILES = 'grid grid-cols-3 gap-2 sm:grid-cols-4'

/** A vegetable that somebody may add: a tap on its photo is enough. */
export function VegetableTile({
  line,
  isInCart,
  onAdd,
}: {
  line: DishLine
  isInCart: boolean
  onAdd: () => void
}) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const packText = usePackText()
  const { veg, packs, total } = line
  const amount = packs ? packText(packs) : t('common.outOfStock')
  const label = packs
    ? t('dishes.addOne', { name: name(veg), amount, price: formatPrice(total) })
    : `${name(veg)}, ${amount}`
  return (
    <button
      type="button"
      onClick={onAdd}
      disabled={!packs}
      aria-label={isInCart ? `${label} (${t('shop.inCart')})` : label}
      className="group/tile border-border bg-card hover:border-primary/60 flex flex-col overflow-hidden rounded-xl border text-left transition-colors disabled:opacity-55"
    >
      <span className="relative block w-full overflow-hidden">
        <VegetableImage
          nameEn={veg.nameEn}
          imageUrl={veg.imageUrl}
          category={veg.category}
          alt=""
          size="card"
          shownWidth="160px"
          className={cn(
            'rounded-none border-0 transition-transform duration-300',
            packs && 'group-hover/tile:scale-106',
          )}
        />
        {packs && (
          <span
            aria-hidden
            className="bg-primary text-primary-foreground absolute right-1.5 bottom-1.5 flex size-8 items-center justify-center rounded-full shadow-md ring-2 ring-white/80 transition-transform group-active/tile:scale-90"
          >
            <Plus className="size-4.5" />
          </span>
        )}
      </span>
      <span className="block w-full p-1.5 pb-2">
        <span className="line-clamp-2 text-xs leading-snug font-semibold break-words">
          {name(veg)}
        </span>
        <span className="text-muted-foreground mt-0.5 block text-xs">
          {amount}
          {packs && (
            <>
              {' · '}
              <MoneyDisplay
                trimZeroPaise
                value={total}
                className="text-foreground text-xs font-bold"
              />
            </>
          )}
        </span>
        {isInCart && (
          <span className="text-primary block text-xs font-semibold">{t('shop.inCart')}</span>
        )}
      </span>
    </button>
  )
}
