import { useTranslation } from 'react-i18next'
import { Plus } from 'lucide-react'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { VegetableImage } from '@/components/VegetableImage'
import { cartItemOf } from '@/features/cart/cartItem'
import { useCartStore } from '@/features/cart/store'
import { useVegetableName } from '@/hooks/useVegetableName'
import { translatePackLabel } from '@/lib/i18nFormatters'
import type { PublicVegetable } from '../types'

/** A few vegetables in short lines, each with a button that puts its usual size in the cart. */
export function VegetablePicks({
  title,
  vegetables,
  'data-testid': testId,
}: {
  title: string
  vegetables: PublicVegetable[]
  'data-testid': string
}) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const addItem = useCartStore((s) => s.addItem)

  const picks = vegetables.flatMap((veg) => {
    const option = veg.options.find((o) => o.defaultOption) ?? veg.options[0]
    return veg.inStock && option?.price != null ? [{ veg, option }] : []
  })
  if (picks.length === 0) return null

  return (
    <section aria-labelledby={`${testId}-title`} className="space-y-2" data-testid={testId}>
      <h3 id={`${testId}-title`} className="text-sm font-semibold">
        {title}
      </h3>
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {picks.map(({ veg, option }) => (
          <li
            key={veg.id}
            className="border-border bg-card flex min-w-0 items-center gap-2 rounded-xl border p-2"
          >
            <VegetableImage
              nameEn={veg.nameEn}
              imageUrl={veg.imageUrl}
              category={veg.category}
              alt=""
              size="xs"
            />
            <span className="min-w-0 flex-1">
              <span className="line-clamp-2 text-sm leading-snug font-medium break-words">
                {name(veg)}
              </span>
              <span className="text-muted-foreground text-xs">
                {translatePackLabel(option.label, t)} ·{' '}
                <MoneyDisplay trimZeroPaise value={String(option.price)} />
              </span>
            </span>
            <button
              type="button"
              onClick={() => addItem(cartItemOf(veg, option))}
              className="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex size-11 shrink-0 items-center justify-center rounded-lg transition-colors"
              aria-label={t('together.add', { name: name(veg) })}
              data-testid={`${testId}-add-${veg.id}`}
            >
              <Plus className="size-5" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
