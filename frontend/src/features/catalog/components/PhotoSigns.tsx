import { useTranslation } from 'react-i18next'
import { Camera, Leaf, TrendingDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { cheaperPercent, isCheaperNow } from '../shopHelpers'
import type { PublicVegetable } from '../types'
import { isPhotoOfToday } from '../vegetableImages'

const SIGN = 'flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold shadow-xs'

/** Small signs on the photo: taken today, went down in price, came from the market today. */
export function PhotoSigns({ vegetable }: { vegetable: PublicVegetable }) {
  const { t } = useTranslation()
  const cheaper = isCheaperNow(vegetable)
  const percent = cheaperPercent(vegetable)
  // Two signs are enough: more of them would hide the photo.
  const photoOfToday = isPhotoOfToday(vegetable.imageUrl) && !(cheaper && vegetable.arrivedToday)
  if (!cheaper && !vegetable.arrivedToday && !photoOfToday) return null
  return (
    <span className="absolute right-2 bottom-2 flex flex-col items-end gap-1">
      {photoOfToday && (
        <span className={cn(SIGN, 'bg-black/65 text-white')}>
          <Camera className="size-3" aria-hidden />
          {t('shop.photoOfToday')}
        </span>
      )}
      {cheaper && (
        // Strong yellow like a price tag; dark letters in both themes.
        <span className={cn(SIGN, 'bg-turmeric text-turmeric-foreground dark:text-turmeric-light')}>
          <TrendingDown className="size-3" aria-hidden />
          {percent > 0 ? t('shop.cheaperBy', { percent }) : t('shop.cheaperNow')}
        </span>
      )}
      {vegetable.arrivedToday && (
        <span className={cn(SIGN, 'bg-primary text-primary-foreground')}>
          <Leaf className="size-3" aria-hidden />
          {t('shop.arrivedToday')}
        </span>
      )}
    </span>
  )
}
