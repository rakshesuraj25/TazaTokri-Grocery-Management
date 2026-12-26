import { Shelf } from '@/components/Shelf'
import { SHOP_SHELF } from '@/features/catalog/shopGrid'
import type { VegetablesBySlug } from '../dishPlan'
import type { Dish } from '../dishes'
import { DishCard } from './DishCard'

/** Dishes in one line that slides. */
export function DishShelf({
  title,
  subtitle,
  dishes,
  vegetables,
  onOpen,
}: {
  title: string
  subtitle?: string
  dishes: Dish[]
  vegetables: VegetablesBySlug
  onOpen: (id: string) => void
}) {
  if (dishes.length === 0) return null
  return (
    <Shelf title={title} subtitle={subtitle} columns={SHOP_SHELF} data-testid="dish-shelf">
      {dishes.map((dish) => (
        <DishCard key={dish.id} dish={dish} vegetables={vegetables} onOpen={onOpen} />
      ))}
    </Shelf>
  )
}
