import { useState } from 'react'
import { FRIENDS } from '@/features/catalog/friends'
import { cn } from '@/lib/utils'
import { DISH_PHOTOS, dishPhotoUrl } from '../dishPhotos'
import type { Dish } from '../dishes'
import { DishBasket } from './DishBasket'

/** Enough vegetables to fill the row in the widest card, and in the panel, where they are bigger. */
const IN_A_ROW = 8
/** How long a vegetable takes to reach the place of the one before it. */
const SECONDS_EACH = 2.5

interface DishPictureProps {
  dish: Dish
  /** The vegetables that slide past, by the name of their photo. */
  slugs: string[]
  /** For the panel: the big photo with round corners, and bigger vegetables. */
  big?: boolean
}

/**
 * The cooked dish, with its vegetables sliding past on the lower edge. Our own basket with the vegetables stands in
 * when there is no photo of the dish. Only for the eye: the names are written beside it.
 */
export function DishPicture({ dish, slugs, big = false }: DishPictureProps) {
  const [hasFailed, setHasFailed] = useState(false)
  const hasPhoto = Boolean(DISH_PHOTOS[dish.id]) && !hasFailed
  return (
    <span aria-hidden className={cn('relative block', hasPhoto && 'pb-4')}>
      <span className={cn('bg-sage block overflow-hidden', big && 'rounded-xl')}>
        {hasPhoto ? (
          <img
            src={dishPhotoUrl(dish.id, big ? 'big' : 'small')}
            alt=""
            width={400}
            height={300}
            loading="lazy"
            decoding="async"
            onError={() => setHasFailed(true)}
            data-testid="dish-photo"
            className={cn(
              'w-full object-cover transition-transform duration-500 group-hover/dish:scale-105',
              big ? 'aspect-[16/10]' : 'aspect-[4/3]',
            )}
          />
        ) : (
          <DishBasket slugs={slugs} className={big ? 'mx-auto max-w-72' : 'w-full'} />
        )}
      </span>
      {hasPhoto && <PassingVegetables slugs={slugs} big={big} />}
    </span>
  )
}

/**
 * They come round again and again: the row is there twice, so the loop has no jump. The browser lets it rest while it
 * is off the screen (`content-visibility`), and it waits while somebody points at the card.
 */
function PassingVegetables({ slugs, big }: { slugs: string[]; big: boolean }) {
  const own = slugs.filter((slug) => FRIENDS[slug])
  if (own.length === 0) return null
  const row = Array.from({ length: Math.ceil(IN_A_ROW / own.length) }, () => own).flat()
  return (
    <span
      className={cn(
        'bg-card border-border/70 absolute inset-x-2 bottom-0 overflow-hidden rounded-full border shadow-sm [content-visibility:auto]',
        big ? 'h-13' : 'h-9.5',
      )}
    >
      <span className="block h-full overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_12%,#000_88%,transparent)]">
        <span
          data-testid="passing-vegetables"
          className="animate-pass flex h-full w-max items-center group-hover/dish:[animation-play-state:paused]"
          style={{ animationDuration: `${row.length * SECONDS_EACH}s` }}
        >
          {[...row, ...row].map((slug, i) => (
            <img
              key={i}
              src={`/friends/${slug}.webp`}
              alt=""
              loading="lazy"
              decoding="async"
              className={cn(
                'shrink-0 object-contain',
                big ? 'h-10 w-16 px-1' : 'h-7.5 w-11 px-0.5',
              )}
            />
          ))}
        </span>
      </span>
    </span>
  )
}
