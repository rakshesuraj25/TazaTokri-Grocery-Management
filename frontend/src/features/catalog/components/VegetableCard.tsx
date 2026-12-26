import { memo, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/react/shallow'
import { Heart, Leaf, ShoppingBasket, TrendingDown } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { PriceTag } from '@/components/PriceTag'
import { StatusBadge } from '@/components/StatusBadge'
import { Stepper } from '@/components/Stepper'
import { VegetableImage } from '@/components/VegetableImage'
import { useVegetableName } from '@/hooks/useVegetableName'
import { flyToCart } from '@/features/cart/flights'
import { useCartStore } from '@/features/cart/store'
import { translatePackLabel } from '@/lib/i18nFormatters'
import { MAX_ITEM_COUNT } from '@/lib/businessRules'
import { dec, mulMoney } from '@/lib/money'
import { cn } from '@/lib/utils'
import { useFavouritesStore } from '../favouritesStore'
import { isCheaperNow, sortPublicOptions } from '../shopHelpers'
import type { PublicUnitOption, PublicVegetable } from '../types'

interface VegetableCardProps {
  vegetable: PublicVegetable
  priority?: boolean
  /** 'row' is the compact list layout (one line per vegetable); same cart rules as the card. */
  layout?: 'card' | 'row'
}

const hasValue = (value: string | number | null | undefined) =>
  value !== undefined && value !== null && value !== ''

/** A small sign on the photo. */
const PHOTO_SIGN =
  'flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold shadow-xs'

/** Strong yellow like a price tag; dark letters in both themes. */
const CHEAPER_SIGN = 'bg-turmeric text-turmeric-foreground dark:text-turmeric-light'

/** One vegetable in the shop. Only redrawn when its own cart lines change, so a long list stays quick. */
export const VegetableCard = memo(function VegetableCard({
  vegetable,
  priority = false,
  layout = 'card',
}: VegetableCardProps) {
  const { t } = useTranslation()
  const { name, subtitle } = useVegetableName()
  const card = useRef<HTMLDivElement>(null)
  // The heart only jumps when it was pressed now, not when the page opens.
  const [justLiked, setJustLiked] = useState(false)
  const sortedOptions = useMemo(() => sortPublicOptions(vegetable.options), [vegetable.options])
  const defaultOpt = sortedOptions.find((o) => o.defaultOption) ?? sortedOptions[0]
  const [selectedUnitId, setSelectedUnitId] = useState<string | number | undefined>(
    defaultOpt?.unitId,
  )

  // Always resolve against current options so async catalog refreshes keep valid selection
  const selectedUnit: PublicUnitOption | undefined =
    sortedOptions.find((o) => String(o.unitId) === String(selectedUnitId)) ?? defaultOpt

  const addItem = useCartStore((s) => s.addItem)
  const updateCount = useCartStore((s) => s.updateCount)
  const cartLines = useCartStore(
    useShallow((s) => s.items.filter((i) => String(i.vegetableId) === String(vegetable.id))),
  )
  const toggleFavourite = useFavouritesStore((s) => s.toggleFavourite)
  const isFav = useFavouritesStore((s) => s.ids.includes(String(vegetable.id)))

  const inCart =
    selectedUnit && cartLines.find((i) => String(i.unitId) === String(selectedUnit.unitId))

  // Total base-unit quantity of this vegetable already in cart across all options
  const totalBaseInCart = cartLines.reduce(
    (acc, i) => acc.add(dec(i.quantityInBaseUnit).mul(i.count)),
    dec(0),
  )
  const availableStock = hasValue(vegetable.availableStock) ? dec(vegetable.availableStock) : null
  const exceedsStockToAddOne =
    availableStock !== null &&
    totalBaseInCart
      .add(selectedUnit ? dec(selectedUnit.quantityInBaseUnit) : dec(0))
      .gt(availableStock)

  const unitLabel =
    selectedUnit?.label ?? t(`units.${vegetable.baseUnit}`, { defaultValue: vegetable.baseUnit })
  const hasPrice = hasValue(selectedUnit?.price)
  const cheaper = isCheaperNow(vegetable)
  /** What the chosen size cost a day ago. */
  const before = cheaper
    ? mulMoney(vegetable.priceBefore!, selectedUnit?.quantityInBaseUnit ?? 1).toFixed(2)
    : null
  const canAddSelected =
    Boolean(selectedUnit) &&
    hasPrice &&
    vegetable.inStock &&
    !exceedsStockToAddOne &&
    (inCart?.count ?? 0) < MAX_ITEM_COUNT

  const handleAdd = () => {
    if (!selectedUnit || !canAddSelected) return
    addItem({
      vegetableId: String(vegetable.id),
      unitId: String(selectedUnit.unitId),
      count: 1,
      nameEn: vegetable.nameEn,
      nameMr: vegetable.nameMr ?? undefined,
      nameHi: vegetable.nameHi ?? undefined,
      unitLabel: selectedUnit.label,
      pricePerUnit: String(selectedUnit.price),
      quantityInBaseUnit: String(selectedUnit.quantityInBaseUnit),
      availableStock: hasValue(vegetable.availableStock)
        ? String(vegetable.availableStock)
        : undefined,
    })
    flyToCart(card.current)
  }

  const sizeChips = (
    <div className="flex flex-wrap gap-1" role="radiogroup" aria-label={t('shop.chooseSize')}>
      {sortedOptions.map((opt) => {
        const active = selectedUnit?.unitId === opt.unitId
        const moreThanInStock =
          availableStock !== null && dec(opt.quantityInBaseUnit).gt(availableStock)
        return (
          <button
            key={opt.unitId}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={moreThanInStock}
            onClick={() => setSelectedUnitId(opt.unitId)}
            className={cn(
              'inline-flex min-h-8 items-center rounded-md border px-2 text-xs font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-45 pointer-coarse:min-h-10 pointer-coarse:px-2.5',
              active
                ? 'border-primary bg-primary/10 text-primary'
                : 'border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground',
            )}
          >
            {translatePackLabel(opt.label, t)}
          </button>
        )
      })}
    </div>
  )

  /** Add button, or the count with minus and plus once it is in the cart: the same height, so nothing jumps. */
  const action = (className: string) =>
    !vegetable.inStock || !hasPrice ? (
      <StatusBadge kind="stock" status="OUT_OF_STOCK" className="self-start" />
    ) : inCart ? (
      <Stepper
        count={inCart.count}
        canIncrease={canAddSelected}
        onChange={(count) => updateCount(String(vegetable.id), String(selectedUnit!.unitId), count)}
        className={className}
      />
    ) : (
      <Button
        size="sm"
        disabled={!canAddSelected}
        onClick={handleAdd}
        className={cn('shrink-0 rounded-lg px-3.5 text-sm pointer-coarse:h-11', className)}
      >
        <ShoppingBasket aria-hidden />
        {t('shop.addToCart')}
      </Button>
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

  if (layout === 'row') {
    return (
      <Card
        ref={card}
        data-testid={`shop-row-${vegetable.id}`}
        className="card-press rise-on-scroll flex items-center gap-3 p-2.5"
      >
        <VegetableImage
          {...photo}
          size="sm"
          className={cn('!size-16 !rounded-lg', !vegetable.inStock && 'opacity-60')}
        />
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-foreground line-clamp-2 min-w-0 text-sm leading-snug font-semibold break-words">
              {name(vegetable)}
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
            <PriceTag
              price={selectedUnit?.price ?? vegetable.pricePerUnit}
              unitLabel={translatePackLabel(unitLabel, t)}
              before={before}
              className="max-w-[45%] shrink-0 justify-end"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            {sizeChips}
            <div className="ml-auto">{action('min-w-24')}</div>
          </div>
        </div>
      </Card>
    )
  }

  return (
    <Card
      ref={card}
      className="group card-press rise-on-scroll @container flex h-full flex-col overflow-hidden"
    >
      <div className="relative overflow-hidden">
        <VegetableImage
          {...photo}
          size="card"
          className={cn(
            '!aspect-[6/5] !rounded-none !border-0 transition-transform duration-200 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100',
            !vegetable.inStock && 'opacity-60',
          )}
        />
        <button
          type="button"
          onClick={() => {
            toggleFavourite(vegetable.id)
            setJustLiked(!isFav)
          }}
          aria-label={t('shop.favouriteToggle', { name: name(vegetable) })}
          aria-pressed={isFav}
          className="text-foreground hover:text-tomato absolute top-0 left-0 flex size-11 items-center justify-center transition-colors"
        >
          <span className="bg-card/90 flex size-8 items-center justify-center rounded-full shadow-xs">
            <Heart
              className={cn(
                'size-4',
                isFav && 'fill-tomato text-tomato',
                justLiked && 'animate-pop',
              )}
              aria-hidden
            />
          </span>
        </button>
        {(vegetable.arrivedToday || cheaper) && (
          <span className="absolute right-2 bottom-2 flex flex-col items-end gap-1">
            {cheaper && (
              <span className={cn(PHOTO_SIGN, CHEAPER_SIGN)}>
                <TrendingDown className="size-3" aria-hidden />
                {t('shop.cheaperNow')}
              </span>
            )}
            {vegetable.arrivedToday && (
              <span className={cn(PHOTO_SIGN, 'bg-primary text-primary-foreground')}>
                <Leaf className="size-3" aria-hidden />
                {t('shop.arrivedToday')}
              </span>
            )}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2 p-2.5 @min-[13rem]:p-3">
        <div>
          <h3 className="text-foreground line-clamp-2 min-h-[2.75em] text-sm leading-snug font-semibold break-words">
            {name(vegetable)}
          </h3>
          {subtitle(vegetable) && (
            <p className="text-muted-foreground line-clamp-1 text-xs break-words">
              {subtitle(vegetable)}
            </p>
          )}
        </div>
        {sizeChips}
        {/* Price beside the button where there is room, else above it. */}
        <div className="mt-auto flex flex-col gap-2 @min-[13rem]:flex-row @min-[13rem]:items-center @min-[13rem]:justify-between">
          <PriceTag
            price={selectedUnit?.price ?? vegetable.pricePerUnit}
            unitLabel={translatePackLabel(unitLabel, t)}
            before={before}
            className="[&>span:first-child]:text-lg"
          />
          {action('@min-[13rem]:min-w-24')}
        </div>
      </div>
    </Card>
  )
})
