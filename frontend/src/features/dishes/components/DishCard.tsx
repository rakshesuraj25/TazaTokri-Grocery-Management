import { useTranslation } from 'react-i18next'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { useVegetableName } from '@/hooks/useVegetableName'
import { planDish, totalOf, type VegetablesBySlug } from '../dishPlan'
import type { Dish } from '../dishes'
import { usePeople } from '../people'
import { DishPicture } from './DishPicture'

/** One dish: how it looks on the table, the vegetables it takes and what they cost today. */
export function DishCard({
  dish,
  vegetables,
  onOpen,
}: {
  dish: Dish
  vegetables: VegetablesBySlug
  onOpen: (id: string) => void
}) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const people = usePeople((s) => s.people)
  const lines = planDish(dish, people, vegetables).filter((line) => !line.small && line.packs)

  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={() => onOpen(dish.id)}
      data-testid={`dish-${dish.id}`}
      className="card-press group/dish bg-card border-border/80 flex size-full flex-col overflow-hidden rounded-xl border text-left shadow-[var(--shadow-card)]"
    >
      <DishPicture dish={dish} slugs={lines.map((line) => line.slug)} />
      <span className="flex flex-1 flex-col gap-0.5 p-2.5">
        <span className="text-foreground line-clamp-2 text-sm leading-snug font-semibold break-words">
          {name(dish)}
        </span>
        <span className="text-muted-foreground text-xs">
          {t('dishes.vegetables', { count: lines.length })}
        </span>
        <span className="mt-auto flex flex-wrap items-baseline gap-x-1.5 pt-0.5">
          <MoneyDisplay
            trimZeroPaise
            value={totalOf(lines).toFixed(2)}
            className="font-display text-foreground text-lg font-extrabold"
          />
          <span className="text-muted-foreground text-xs">{t('dishes.forPeople', { people })}</span>
        </span>
      </span>
    </button>
  )
}
