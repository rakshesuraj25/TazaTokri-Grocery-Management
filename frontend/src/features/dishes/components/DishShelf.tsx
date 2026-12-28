import { Shelf } from '@/components/Shelf'
import { DISH_SHELF } from '@/features/catalog/shopGrid'
import type { VegetablesBySlug } from '../dishPlan'
import type { Dish } from '../dishes'
import { DishCard } from './DishCard'

/** Dishes in one line that slides, on big photos. */
export function DishShelf({
  title,
  subtitle,
  dishes,
  vegetables,
  onOpen,
  withStar = false,
}: {
  title: string
  subtitle?: string
  dishes: Dish[]
  vegetables: VegetablesBySlug
  onOpen: (id: string) => void
  /** The first one is the dish of the day. */
  withStar?: boolean
}) {
  if (dishes.length === 0) return null
  return (
    <Shelf title={title} subtitle={subtitle} columns={DISH_SHELF} data-testid="dish-shelf">
      {dishes.map((dish, i) => (
        <DishCard
          key={dish.id}
          dish={dish}
          vegetables={vegetables}
          onOpen={onOpen}
          place={i}
          isStar={withStar && i === 0}
        />
      ))}
    </Shelf>
  )
}
