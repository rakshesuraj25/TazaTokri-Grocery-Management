import { useMemo, type CSSProperties } from 'react'
import { FRIENDS } from '@/features/catalog/friends'
import { vegetableSlug } from '@/features/catalog/vegetableImages'
import { cn } from '@/lib/utils'
import { useCartStore } from '../store'

/** Where up to five vegetables stand, in percent of the tokri, from the back to the front. */
const PLACES = [
  { left: 8, height: 92, turn: -16 },
  { left: 52, height: 96, turn: 12 },
  { left: 30, height: 84, turn: -3 },
  { left: 14, height: 62, turn: -8 },
  { left: 50, height: 60, turn: 9 },
]

/**
 * Our cane tokri from the front, with what the customer has chosen: the newest vegetables stand in it. It fills while
 * they shop. Give it a width.
 */
export function CartTokri({ places = 3, className }: { places?: 3 | 5; className?: string }) {
  const items = useCartStore((s) => s.items)
  const inside = useMemo(
    () =>
      [...new Set(items.map((item) => vegetableSlug(item.nameEn)))]
        .filter((slug) => FRIENDS[slug])
        .slice(-places),
    [items, places],
  )
  return (
    <span
      aria-hidden
      data-testid="cart-tokri"
      data-full={inside.length}
      className={cn('relative block aspect-[320/240]', className)}
    >
      {inside.map((slug, i) => (
        <img
          key={slug}
          src={`/friends/${slug}.webp`}
          alt=""
          className="animate-drop-in absolute bottom-[31%] w-auto max-w-[48%] object-contain object-bottom"
          style={
            {
              left: `${PLACES[i].left}%`,
              maxHeight: `${PLACES[i].height * 0.62}%`,
              rotate: `${PLACES[i].turn}deg`,
            } as CSSProperties
          }
        />
      ))}
      <img src="/basket.svg" alt="" className="absolute inset-0 size-full" />
    </span>
  )
}
