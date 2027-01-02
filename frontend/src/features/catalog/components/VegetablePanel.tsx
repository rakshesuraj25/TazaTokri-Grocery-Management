import { useTranslation } from 'react-i18next'
import { MapPin, Refrigerator } from 'lucide-react'
import { PriceTag } from '@/components/PriceTag'
import { SidePanel, SidePanelBody, SidePanelFooter } from '@/components/SidePanel'
import { VegetableImage } from '@/components/VegetableImage'
import { TogetherSuggestions } from '@/features/cart/components/TogetherSuggestions'
import { DishShelf } from '@/features/dishes/components/DishShelf'
import { dishesWith, type VegetablesBySlug } from '@/features/dishes/dishPlan'
import { keepFresh } from '@/features/orders/keepFresh'
import { pickName, useVegetableName } from '@/hooks/useVegetableName'
import { useLast } from '@/hooks/useLast'
import { translatePackLabel } from '@/lib/i18nFormatters'
import { cn } from '@/lib/utils'
import type { PublicVegetable } from '../types'
import { useBuyVegetable } from '../useBuyVegetable'
import { vegetableSlug } from '../vegetableImages'
import { BuyButton } from './BuyButton'
import { FavouriteButton } from './FavouriteButton'
import { PhotoSigns } from './PhotoSigns'
import { ShareButton } from './ShareButton'
import { SizeChoice } from './SizeChoice'

interface VegetablePanelProps {
  /** The vegetable to show; nothing closes the panel. */
  vegetable: PublicVegetable | undefined
  vegetables: VegetablesBySlug
  onOpenDish: (id: string) => void
  onClose: () => void
}

/** One vegetable up close: every size with its price, how to keep it, and what to cook with it. */
export function VegetablePanel({
  vegetable,
  vegetables,
  onOpenDish,
  onClose,
}: VegetablePanelProps) {
  const { name, lang } = useVegetableName()
  const shown = useLast(vegetable)
  // At the market the same vegetable goes by three names.
  const otherNames = shown
    ? ['en', 'mr', 'hi']
        .filter((code) => !lang.startsWith(code))
        .map((code) => pickName(shown, code))
        .filter((other, i, all) => other !== name(shown) && all.indexOf(other) === i)
        .join(' · ')
    : ''
  return (
    <SidePanel
      open={Boolean(vegetable)}
      onOpenChange={(open) => !open && onClose()}
      title={shown ? name(shown) : ''}
      subtitle={otherNames}
      data-testid="vegetable-panel"
    >
      {shown && (
        <VegetableDetails
          key={shown.id}
          vegetable={shown}
          vegetables={vegetables}
          onOpenDish={onOpenDish}
        />
      )}
    </SidePanel>
  )
}

function VegetableDetails({
  vegetable,
  vegetables,
  onOpenDish,
}: Omit<VegetablePanelProps, 'vegetable' | 'onClose'> & { vegetable: PublicVegetable }) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const buy = useBuyVegetable(vegetable)
  const [tip] = keepFresh([vegetable.nameEn])

  return (
    <>
      <SidePanelBody>
        <div className="relative">
          <VegetableImage
            nameEn={vegetable.nameEn}
            nameMr={vegetable.nameMr}
            nameHi={vegetable.nameHi}
            imageUrl={vegetable.imageUrl}
            category={vegetable.category}
            size="card"
            shownWidth="28rem"
            priority
            className={cn('!aspect-[16/10] max-h-80', !vegetable.inStock && 'opacity-60')}
          />
          <FavouriteButton vegetable={vegetable} />
          <ShareButton title={name(vegetable)} search={`?veg=${vegetable.id}`} />
          <PhotoSigns vegetable={vegetable} />
        </div>

        {vegetable.cameFrom && (
          <p className="flex items-start gap-2 text-sm font-semibold">
            <MapPin className="text-rani-ink mt-0.5 size-4 shrink-0" aria-hidden />
            <span className="min-w-0 break-words">
              {t('story.cameFrom', { place: vegetable.cameFrom })}
            </span>
          </p>
        )}

        <SizeChoice buy={buy} withPrices />

        <div className="bg-sage/60 flex items-start gap-3 rounded-xl p-3">
          <Refrigerator className="text-primary mt-0.5 size-5 shrink-0" aria-hidden />
          <div className="min-w-0">
            <h3 className="text-sm font-semibold">{t('shop.keepIt')}</h3>
            <p className="text-muted-foreground text-sm leading-relaxed">
              {t(`keepFresh.way.${tip.way}`)}
            </p>
          </div>
        </div>

        <DishShelf
          title={t('dishes.cookWithIt')}
          dishes={dishesWith(vegetableSlug(vegetable.nameEn), vegetables)}
          vegetables={vegetables}
          onOpen={onOpenDish}
        />
        <TogetherSuggestions vegetableId={vegetable.id} />
      </SidePanelBody>

      <SidePanelFooter>
        <div className="flex items-center justify-between gap-3">
          <PriceTag
            price={buy.size?.price ?? vegetable.pricePerUnit}
            unitLabel={
              buy.size
                ? translatePackLabel(buy.size.label, t)
                : t(`units.${vegetable.baseUnit}`, { defaultValue: vegetable.baseUnit })
            }
            before={buy.before}
            kiloPrice={buy.kiloPrice}
            size="lg"
          />
          <BuyButton buy={buy} className="h-11 min-w-36 text-base" />
        </div>
      </SidePanelFooter>
    </>
  )
}
