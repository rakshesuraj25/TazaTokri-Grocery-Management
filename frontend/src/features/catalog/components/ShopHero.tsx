import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ClipboardList, Clock, Sprout, Truck } from 'lucide-react'
import { VegetableImage } from '@/components/VegetableImage'
import { GreetingLine } from '@/features/auth/components/Greeting'
import { isSameDayDeliveryIST } from '@/lib/businessRules'
import { usePublicStoreSettings } from '@/features/settings/hooks'
import { useDayPart } from '@/hooks/useDayPart'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { fmtDate, todayIST } from '@/lib/dates'
import { formatClock } from '@/lib/i18nFormatters'
import { formatPrice } from '@/lib/money'
import type { PublicVegetable } from '../types'
import { FallingLeaves } from './FallingLeaves'
import { GreetingFriends } from './GreetingFriends'

/** The shop's welcome: one low card with the delivery rules and the "paste your list" button. */
export function ShopHero({
  onOpenList,
  friends = [],
  onPickFriend,
}: {
  onOpenList?: () => void
  /** The vegetables that greet in front of the photo, in this order. */
  friends?: PublicVegetable[]
  onPickFriend?: (vegetable: PublicVegetable) => void
}) {
  const { t } = useTranslation()
  const { settings } = usePublicStoreSettings()
  const part = useDayPart()
  const isSameDay = isSameDayDeliveryIST(new Date(), settings.cutoffTime)
  const [photoFailed, setPhotoFailed] = useState(false)
  const isTablet = useMediaQuery('(min-width: 640px)')
  const isPc = useMediaQuery('(min-width: 1024px)')
  const title = t('shop.editorialHeroTitle')

  return (
    <section
      data-eyes-follow
      className="bg-card border-border/80 grid grid-cols-[minmax(0,1fr)_6.5rem] overflow-hidden rounded-xl border shadow-[var(--shadow-card)] sm:grid-cols-[minmax(0,1fr)_12rem] lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(16rem,0.9fr)]"
    >
      <div className="min-w-0 space-y-1.5 p-4 lg:self-center lg:px-6 lg:py-5">
        <GreetingLine>{t(`greeting.cook.${part}`)}</GreetingLine>
        <p className="text-primary flex items-start gap-1.5 text-xs font-semibold">
          <Sprout className="mt-px size-3.5 shrink-0" aria-hidden />
          <span>{t('shop.pickedFresh', { date: fmtDate(todayIST()) })}</span>
        </p>
        <h1 className="font-organic text-foreground text-2xl leading-tight font-semibold sm:text-3xl xl:text-4xl">
          {title}
        </h1>
        <p className="text-muted-foreground text-sm">{t('shop.hero.subtitle')}</p>
      </div>

      <div className="border-border/70 col-span-2 row-start-2 min-w-0 space-y-2.5 border-t p-4 lg:col-span-1 lg:row-start-auto lg:self-center lg:border-t-0 lg:border-l lg:px-6 lg:py-2">
        <p className="flex items-start gap-2 text-sm">
          <Clock className="text-primary mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            {t(isSameDay ? 'shop.cutoffBefore' : 'shop.cutoffAfter', {
              time: formatClock(settings.cutoffTime, t),
            })}
          </span>
        </p>
        <p data-testid="shop-delivery-strip" className="flex items-start gap-2 text-sm">
          <Truck className="text-primary mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            {t('shop.deliveryStripSummary', {
              min: formatPrice(settings.minOrder),
              free: formatPrice(settings.freeDeliveryAbove),
              fee: formatPrice(settings.deliveryFee),
            })}
          </span>
        </p>
        {onOpenList && (
          <button
            type="button"
            onClick={onOpenList}
            data-testid="shop-list-open"
            className="border-primary/40 bg-primary/5 hover:bg-primary/10 hover:border-primary flex min-h-12 w-full items-center gap-3 rounded-lg border border-dashed px-3 py-2 text-left transition-colors"
          >
            <ClipboardList className="text-primary size-5 shrink-0" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block text-sm leading-snug font-bold">{t('shopList.open')}</span>
              <span className="text-muted-foreground block text-xs leading-snug">
                {t('shopList.openHint')}
              </span>
            </span>
          </button>
        )}
      </div>

      <div className="bg-surface-subtle relative col-start-2 row-start-1 min-h-32 overflow-hidden lg:col-start-3 lg:min-h-44">
        {photoFailed ? (
          <VegetableImage
            nameEn="Tomato"
            size="card"
            priority
            className="!absolute !inset-0 !aspect-auto !rounded-none !border-0"
          />
        ) : (
          <img
            src="/hero-produce.jpg"
            alt={title}
            loading="eager"
            fetchPriority="high"
            decoding="async"
            onError={() => setPhotoFailed(true)}
            className="animate-settle absolute inset-0 h-full w-full object-cover object-center"
          />
        )}
        {friends.length > 0 && (
          <>
            {/* As with a real camera: what is behind them is a little out of focus. */}
            <div className="absolute inset-0 bg-linear-to-t from-black/45 to-transparent to-70% mask-t-from-55% mask-t-to-90% backdrop-blur-[2px]" />
            <GreetingFriends
              vegetables={friends}
              places={isPc ? 3 : isTablet ? 2 : 1}
              withPrices
              onPick={onPickFriend}
            />
          </>
        )}
        <FallingLeaves />
      </div>
    </section>
  )
}
