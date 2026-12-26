import type { CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { VegetableImage } from '@/components/VegetableImage'
import { isCheaperNow } from '@/features/catalog/shopHelpers'
import type { PublicVegetable } from '@/features/catalog/types'
import { useVegetableName } from '@/hooks/useVegetableName'
import { cn } from '@/lib/utils'
import { boardColour, formatBoardPrice } from '../priceBoard'

const TAG =
  'mr-[calc(var(--u)*8)] inline-block rounded-full px-[calc(var(--u)*12)] text-[length:calc(var(--u)*18)] leading-[1.5] font-bold'

/**
 * One vegetable on the rate board: photo, name and a yellow price tag like the ones in the market. All sizes are
 * in design pixels (`--u`), so the TV and the list on a phone use the same card.
 */
export function BoardItem({
  veg,
  trending = false,
  order = 0,
}: {
  veg: PublicVegetable
  trending?: boolean
  /** Place on the page: the cards appear one after another. */
  order?: number
}) {
  const { t } = useTranslation()
  const { name, subtitle } = useVegetableName()
  const soldOut = !veg.inStock
  const cheaper = isCheaperNow(veg)
  return (
    <li
      data-testid={`board-item-${veg.id}`}
      style={{ '--order': order } as CSSProperties}
      className={cn(
        'board-in relative flex min-w-0 items-center gap-[calc(var(--u)*18)] overflow-hidden rounded-[calc(var(--u)*20)] border border-white/12 bg-white/7 py-[calc(var(--u)*8)] pr-[calc(var(--u)*16)] pl-[calc(var(--u)*18)]',
        soldOut && 'bg-white/3',
      )}
    >
      <span
        aria-hidden
        className={cn(
          'absolute inset-y-0 left-0 w-[calc(var(--u)*7)]',
          boardColour(veg.category),
          soldOut && 'opacity-40',
        )}
      />
      <div
        className={cn(
          'w-[calc(var(--u)*104*var(--photo,1))] shrink-0',
          soldOut && 'opacity-45 grayscale',
        )}
      >
        <VegetableImage
          nameEn={veg.nameEn}
          imageUrl={veg.imageUrl}
          category={veg.category}
          alt=""
          size="card"
          priority
          className="rounded-[calc(var(--u)*16)] border-white/20"
        />
      </div>
      <div className={cn('min-w-0 flex-1', soldOut && 'text-white/65')}>
        <p className="text-[length:calc(var(--u)*30)] leading-[1.12] font-semibold break-words">
          {name(veg)}
        </p>
        {subtitle(veg) && (
          <p className="text-[length:calc(var(--u)*21)] leading-tight break-words text-white/70">
            {subtitle(veg)}
          </p>
        )}
        {!soldOut && (veg.arrivedToday || trending || cheaper) && (
          <p className="mt-[calc(var(--u)*4)] leading-none">
            {cheaper && (
              <span className={cn(TAG, 'bg-amber-300/20 text-amber-200')}>
                {t('shop.cheaperNow')}
              </span>
            )}
            {veg.arrivedToday && (
              <span className={cn(TAG, 'bg-emerald-300/20 text-emerald-200')}>
                {t('shop.arrivedToday')}
              </span>
            )}
            {/* There is room for two signs. */}
            {trending && !(cheaper && veg.arrivedToday) && (
              <span
                className={cn(TAG, 'bg-white/15 text-white')}
                data-testid={`trend-tag-${veg.id}`}
              >
                {t('trending.tag')}
              </span>
            )}
          </p>
        )}
      </div>
      {soldOut ? (
        <p className="shrink-0 rounded-[calc(var(--u)*12)] border border-white/25 px-[calc(var(--u)*14)] py-[calc(var(--u)*8)] text-[length:calc(var(--u)*24)] font-semibold text-white/75">
          {t('staff.pricing.boardSoldOut')}
        </p>
      ) : (
        <p className="price-tag money-num font-display shrink-0 bg-amber-300 py-[calc(var(--u)*8)] pr-[calc(var(--u)*16)] pl-[calc(var(--u)*34)] text-right text-[length:calc(var(--u)*42)] leading-none font-extrabold text-[#122017]">
          {formatBoardPrice(veg.pricePerUnit!)}
          <span className="mt-[calc(var(--u)*5)] block text-[length:calc(var(--u)*21)] font-semibold">
            / {t(`units.${veg.baseUnit}`, { defaultValue: veg.baseUnit })}
          </span>
        </p>
      )}
    </li>
  )
}
