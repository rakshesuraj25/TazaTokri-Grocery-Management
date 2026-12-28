import { MoneyDisplay } from '@/components/MoneyDisplay'
import { DishPhoto } from '@/features/dishes/components/DishPhoto'
import { planDish, totalOf, type VegetablesBySlug } from '@/features/dishes/dishPlan'
import type { Dish } from '@/features/dishes/dishes'
import { usePeople, useServings } from '@/features/dishes/people'
import { useVegetableName } from '@/hooks/useVegetableName'

/** A dish on the Chef's menu: its photo, its name and what its vegetables cost today. */
export function DishTile({
  dish,
  vegetables,
  note,
  onOpen,
}: {
  dish: Dish
  vegetables: VegetablesBySlug
  /** Why it is here, for example why it goes with another dish. */
  note?: string | null
  onOpen: (id: string) => void
}) {
  const { name } = useVegetableName()
  const servings = useServings()
  const isPlain = usePeople((s) => s.plain)
  const lines = planDish(dish, servings, vegetables, isPlain).filter(
    (line) => !line.small && line.packs,
  )
  return (
    <button
      type="button"
      onClick={() => onOpen(dish.id)}
      data-testid={`menu-${dish.id}`}
      className="group/dish border-border bg-card hover:border-primary/60 flex flex-col overflow-hidden rounded-2xl border text-left shadow-[var(--shadow-card)] transition-colors"
    >
      <span aria-hidden className="block aspect-[4/3] w-full overflow-hidden bg-[#26180d]">
        <DishPhoto
          dish={dish}
          slugs={lines.map((line) => line.slug)}
          className="transition-transform duration-500 group-hover/dish:scale-106"
        />
      </span>
      <span className="flex w-full flex-1 flex-col p-2.5">
        <span className="font-organic line-clamp-2 leading-tight font-semibold break-words">
          {name(dish)}
        </span>
        {note && <span className="text-muted-foreground mt-0.5 text-xs">{note}</span>}
        <MoneyDisplay
          trimZeroPaise
          value={totalOf(lines).toFixed(2)}
          className="text-primary mt-auto pt-1 text-sm font-bold"
        />
      </span>
    </button>
  )
}
