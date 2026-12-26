import { Shelf, type ShelfProps } from '@/components/Shelf'
import { SHOP_SHELF } from '../shopGrid'
import type { PublicVegetable } from '../types'
import { VegetableCard } from './VegetableCard'

interface ProductShelfProps extends Omit<ShelfProps, 'columns' | 'children' | 'count'> {
  vegetables: PublicVegetable[]
  /** Load the photos at once, for a shelf at the top of the page. */
  priority?: boolean
}

/** A short list of products in one line that slides. */
export function ProductShelf({ vegetables, priority = false, ...shelf }: ProductShelfProps) {
  return (
    <Shelf {...shelf} count={vegetables.length} columns={SHOP_SHELF}>
      {vegetables.map((vegetable) => (
        <div key={vegetable.id}>
          <VegetableCard vegetable={vegetable} priority={priority} />
        </div>
      ))}
    </Shelf>
  )
}
