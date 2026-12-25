import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, ClipboardList, Clock, Sprout, Truck } from 'lucide-react'
import { VegetableImage } from '@/components/VegetableImage'
import { useAuthStore } from '@/features/auth/store'
import { postLoginPath } from '@/features/auth/roles'
import { isSameDayDeliveryIST } from '@/lib/businessRules'
import { usePublicStoreSettings } from '@/features/settings/hooks'
import { fmtDate, todayIST } from '@/lib/dates'
import { formatClock } from '@/lib/i18nFormatters'
import { formatPrice } from '@/lib/money'

/** The shop's welcome: one low card with the delivery rules and the "paste your list" button. */
export function ShopHero({ onOpenList }: { onOpenList?: () => void }) {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)
  const { settings } = usePublicStoreSettings()
  const isSameDay = isSameDayDeliveryIST(new Date(), settings.cutoffTime)
  const worksHere = user?.roles.some((r) => r === 'OWNER' || r === 'STAFF' || r === 'DELIVERY')
  const [photoFailed, setPhotoFailed] = useState(false)
  const title = t('shop.editorialHeroTitle')

  return (
    <section className="bg-card border-border/80 grid grid-cols-[minmax(0,1fr)_6.5rem] overflow-hidden rounded-xl border shadow-[var(--shadow-card)] sm:grid-cols-[minmax(0,1fr)_12rem] lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(16rem,0.9fr)]">
      <div className="min-w-0 space-y-1.5 p-4 lg:self-center lg:px-6 lg:py-5">
        <p className="text-primary flex items-start gap-1.5 text-xs font-semibold">
          <Sprout className="mt-px size-3.5 shrink-0" aria-hidden />
          <span>{t('shop.pickedFresh', { date: fmtDate(todayIST()) })}</span>
        </p>
        <h1 className="font-organic text-foreground text-2xl leading-tight font-semibold sm:text-3xl xl:text-4xl">
          {title}
        </h1>
        <p className="text-muted-foreground text-sm">{t('shop.hero.subtitle')}</p>
        {user && worksHere && (
          <Link
            to={postLoginPath(user.roles)}
            className="text-primary inline-flex items-center gap-1 text-sm font-semibold underline-offset-4 hover:underline"
          >
            {t('landing.continueAs')}
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        )}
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

      <div className="bg-surface-subtle relative col-start-2 row-start-1 min-h-32 lg:col-start-3 lg:min-h-44">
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
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
        )}
      </div>
    </section>
  )
}
