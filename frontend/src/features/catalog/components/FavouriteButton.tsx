import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Heart } from 'lucide-react'
import { useVegetableName } from '@/hooks/useVegetableName'
import { cn } from '@/lib/utils'
import { useFavouritesStore } from '../favouritesStore'
import type { PublicVegetable } from '../types'

/** The heart on a photo. */
export function FavouriteButton({ vegetable }: { vegetable: PublicVegetable }) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const toggleFavourite = useFavouritesStore((s) => s.toggleFavourite)
  const isFav = useFavouritesStore((s) => s.ids.includes(String(vegetable.id)))
  // The heart only jumps when it was pressed now, not when the page opens.
  const [justLiked, setJustLiked] = useState(false)
  return (
    <button
      type="button"
      onClick={() => {
        toggleFavourite(vegetable.id)
        setJustLiked(!isFav)
      }}
      aria-label={t('shop.favouriteToggle', { name: name(vegetable) })}
      aria-pressed={isFav}
      className="text-foreground hover:text-tomato absolute top-0 left-0 z-10 flex size-11 items-center justify-center transition-colors"
    >
      <span className="bg-card/90 flex size-8 items-center justify-center rounded-full shadow-xs">
        <Heart
          className={cn('size-4', isFav && 'fill-tomato text-tomato', justLiked && 'animate-pop')}
          aria-hidden
        />
      </span>
    </button>
  )
}
