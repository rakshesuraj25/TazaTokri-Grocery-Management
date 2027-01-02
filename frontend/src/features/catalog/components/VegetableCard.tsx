import { memo, useContext, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Card } from '@/components/ui/card'
import { PriceTag } from '@/components/PriceTag'
import { TokriRing } from '@/components/brand/TokriRing'
import { VegetableImage } from '@/components/VegetableImage'
import { useVegetableName } from '@/hooks/useVegetableName'
import { flyToCart } from '@/features/cart/flights'
import { translatePackLabel } from '@/lib/i18nFormatters'
import { formatPrice } from '@/lib/money'
import { cn } from '@/lib/utils'
import { OpenVegetable } from '../openVegetable'
import { isCheaperNow } from '../shopHelpers'
import type { PublicVegetable } from '../types'
import { useBuyVegetable } from '../useBuyVegetable'
import { BuyButton } from './BuyButton'
import { FavouriteButton } from './FavouriteButton'
import { PhotoSigns } from './PhotoSigns'
import { SizeChoice } from './SizeChoice'

interface VegetableCardProps {
  vegetable: PublicVegetable
  priority?: boolean
  /** 'row' is the compact list layout (one line per vegetable); same cart rules as the card. */
  layout?: 'card' | 'row'
}

/** One vegetable in the shop. Only redrawn when its own cart lines change, so a long list stays quick. */
export const VegetableCard = memo(function VegetableCard({
  vegetable,
  priority = false,
  layout = 'card',
}: VegetableCardProps) {
  const { t } = useTranslation()
  const { name, subtitle } = useVegetableName()
  const card = useRef<HTMLDivElement>(null)
  const openVegetable = useContext(OpenVegetable)
  const buy = useBuyVegetable(vegetable)

  /** The name opens the details; so does the rest of the card, except what lies above it (`z-10`). */
  const title = openVegetable ? (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={() => openVegetable(vegetable.id)}
      className="focus-visible:after:ring-ring text-left outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-inset"
    >
      {name(vegetable)}
    </button>
  ) : (
    name(vegetable)
  )

  const photo = {
    nameEn: vegetable.nameEn,
    nameMr: vegetable.nameMr,
    nameHi: vegetable.nameHi,
    imageUrl: vegetable.imageUrl,
    category: vegetable.category,
    alt: name(vegetable),
    priority,
  }
  const price = {
    price: buy.size?.price ?? vegetable.pricePerUnit,
    unitLabel: buy.size
      ? translatePackLabel(buy.size.label, t)
      : t(`units.${vegetable.baseUnit}`, { defaultValue: vegetable.baseUnit }),
    before: buy.before,
    kiloPrice: buy.kiloPrice,
  }
  const onAdded = () => flyToCart(card.current)

  if (layout === 'row') {
    const cheaper = isCheaperNow(vegetable)
    return (
      <Card
        ref={card}
        data-testid={`shop-row-${vegetable.id}`}
        className="card-press rise-on-scroll relative flex items-center gap-3 p-2.5"
      >
        <VegetableImage
          {...photo}
          size="sm"
          className={cn('!size-16 !rounded-lg', !vegetable.inStock && 'opacity-60')}
        />
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-foreground line-clamp-2 min-w-0 text-sm leading-snug font-semibold break-words">
              {title}
              {(vegetable.arrivedToday || cheaper) && (
                <span className="flex flex-wrap gap-x-2 text-xs font-semibold">
                  {vegetable.arrivedToday && (
                    <span className="text-primary">{t('shop.arrivedToday')}</span>
                  )}
                  {cheaper && (
                    <span className="text-turmeric-foreground">{t('shop.cheaperNow')}</span>
                  )}
                </span>
              )}
            </h3>
            <PriceTag {...price} className="max-w-[45%] shrink-0 justify-end" />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <SizeChoice buy={buy} className="relative z-10" />
            <div className="relative z-10 ml-auto">
              <BuyButton buy={buy} onAdded={onAdded} className="min-w-24" />
            </div>
          </div>
        </div>
      </Card>
    )
  }

  return (
    <Card
      ref={card}
      className="group card-press rise-on-scroll @container relative flex h-full flex-col overflow-hidden hover:shadow-[var(--shadow-floating)]"
    >
      <div className="relative mx-auto mt-2.5 w-[88%] max-w-48">
        <TokriRing className="transition-transform duration-200 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100">
          <VegetableImage
            {...photo}
            size="card"
            className={cn('!rounded-none !border-0', !vegetable.inStock && 'opacity-60')}
          />
        </TokriRing>
        <PhotoSigns vegetable={vegetable} />
      </div>
      <FavouriteButton vegetable={vegetable} />

      <div className="flex flex-1 flex-col gap-2 p-2.5 @min-[13rem]:p-3">
        <div className="mb-auto">
          <h3 className="text-foreground line-clamp-2 text-[15px] leading-snug font-bold break-words @min-[13rem]:text-base">
            {title}
          </h3>
          {(vegetable.cameFrom || subtitle(vegetable)) && (
            <p className="text-muted-foreground line-clamp-1 text-xs break-words">
              {vegetable.cameFrom
                ? t('story.cameFrom', { place: vegetable.cameFrom })
                : subtitle(vegetable)}
            </p>
          )}
        </div>
        <SizeChoice buy={buy} className="relative z-10" />
        {/* The price always takes two lines, so the sizes and buttons of a row stand on one line. */}
        <div className="grid gap-2 @min-[14rem]:grid-cols-[minmax(0,1fr)_auto] @min-[14rem]:items-center">
          <div className="min-w-0">
            <PriceTag
              price={price.price}
              before={price.before}
              isOnStall
              className="flex-nowrap gap-1.5 whitespace-nowrap [&>span:first-child]:text-xl [&>span:first-child]:leading-tight"
            />
            <p className="text-muted-foreground money-num text-xs leading-tight tracking-tight">
              {price.price != null && `/ ${price.unitLabel}`}
              {price.kiloPrice != null &&
                ` · ${t('shop.perKilo', { price: formatPrice(price.kiloPrice) })}`}
            </p>
          </div>
          <BuyButton buy={buy} onAdded={onAdded} className="relative z-10 @min-[14rem]:min-w-24" />
        </div>
      </div>
    </Card>
  )
})
