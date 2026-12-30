import { useState } from 'react'
import { publicAddress } from '@/lib/api'
import { cn } from '@/lib/utils'
import { DISH_PHOTOS, dishPhotoUrl } from '../dishPhotos'
import type { Dish } from '../dishes'
import { useOwnDishPhotos } from '../ownPhotos'
import { DishBasket } from './DishBasket'

/**
 * The cooked dish; it fills the block it is in: the shop's own photo, else the photo of the app. Our own basket with the
 * vegetables stands in when there is no photo of the dish. Only for the eye: the name is written beside it.
 */
export function DishPhoto({
  dish,
  slugs,
  big = false,
  className,
}: {
  dish: Dish
  /** For the basket: the vegetables, by the name of their photo. */
  slugs: string[]
  /** Loads the big photo. */
  big?: boolean
  className?: string
}) {
  const own = useOwnDishPhotos()[dish.id]
  const [failed, setFailed] = useState<string[]>([])
  const src = [
    own && publicAddress(own),
    DISH_PHOTOS[dish.id] && dishPhotoUrl(dish.id, big ? 'big' : 'small'),
  ].find((url) => url && !failed.includes(url))
  if (!src) {
    return (
      <span
        className={cn(
          'flex size-full items-start justify-center bg-linear-to-b from-[#5d7c3f] to-[#22331a]',
          className,
        )}
      >
        <DishBasket slugs={slugs} className="mt-[4%] w-full max-w-72" />
      </span>
    )
  }
  return (
    <img
      src={src}
      alt=""
      width={big ? 800 : 400}
      height={big ? 600 : 300}
      loading="lazy"
      decoding="async"
      onError={() => setFailed((urls) => [...urls, src])}
      data-testid="dish-photo"
      className={cn(
        'size-full bg-linear-to-br from-[#b98a4c] to-[#5b3a1c] object-cover text-transparent',
        className,
      )}
    />
  )
}
