import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ClipboardList, Clock, Sprout } from 'lucide-react'
import { VegetableImage } from '@/components/VegetableImage'
import { GreetingLine } from '@/features/auth/components/Greeting'
import { deliveryDayText, nextDelivery } from '@/features/settings/deliveryDay'
import { usePublicStoreSettings } from '@/features/settings/hooks'
import { useDayPart } from '@/hooks/useDayPart'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { fmtDate, todayIST } from '@/lib/dates'
import type { PublicVegetable } from '../types'
import { FallingLeaves } from './FallingLeaves'
import { FreeDeliverySign } from './FreeDeliverySign'
import { GreetingFriends } from './GreetingFriends'

/** The shop's welcome: a deep green card with the free delivery sign and the "paste your list" button. */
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
  const isSameDay = nextDelivery(settings).isToday
  const [photoFailed, setPhotoFailed] = useState(false)
  const isTablet = useMediaQuery('(min-width: 640px)')
  const isPc = useMediaQuery('(min-width: 1024px)')
  const title = t('shop.editorialHeroTitle')

  return (
    <section
      data-eyes-follow
      className="relative isolate grid grid-cols-[minmax(0,1fr)_7rem] overflow-hidden rounded-3xl bg-linear-to-br from-[#0f7c3e] via-[#0b5f30] to-[#074322] shadow-[var(--shadow-floating)] sm:grid-cols-[minmax(0,1fr)_14rem] lg:grid-cols-[minmax(0,1.15fr)_minmax(17rem,0.85fr)_minmax(17rem,0.95fr)] dark:from-[#12502d] dark:via-[#0d3a21] dark:to-[#092716]"
    >
      {/* `dark`: light words on the green card, also when the rest of the page is light. */}
      <div className="dark text-foreground min-w-0 space-y-2 p-4 sm:p-6 lg:self-center lg:py-7">
        <GreetingLine className="[&_span_span]:text-foreground/80">
          {t(part === 'morning' && !isSameDay ? 'greeting.cook.tomorrow' : `greeting.cook.${part}`)}
        </GreetingLine>
        <h1 className="font-display text-[2rem] leading-[1.02] font-extrabold text-balance sm:text-5xl xl:text-[3.5rem]">
          {title}
        </h1>
        <div aria-hidden className="gold-rule w-14" />
        <p className="text-foreground/85 text-sm max-sm:sr-only sm:text-base">{t('shop.hero.subtitle')}</p>
        <p className="text-turmeric flex items-start gap-1.5 text-xs font-semibold sm:text-sm">
          <Sprout className="mt-px size-4 shrink-0" aria-hidden />
          <span>{t('shop.pickedFresh', { date: fmtDate(todayIST()) })}</span>
        </p>
      </div>

      <div className="dark text-foreground col-span-2 row-start-2 min-w-0 space-y-3 p-4 pt-0 sm:grid sm:grid-cols-2 sm:items-center sm:gap-4 sm:space-y-0 sm:px-6 sm:pb-6 lg:col-span-1 lg:row-start-auto lg:block lg:space-y-3 lg:self-center lg:px-0 lg:py-5">
        <FreeDeliverySign />
        <div className="space-y-2.5">
          <p className="flex items-start gap-2 text-sm">
            <Clock className="text-turmeric mt-0.5 size-4 shrink-0" aria-hidden />
            <span>{deliveryDayText(settings, t)}</span>
          </p>
          {onOpenList && (
            <button
              type="button"
              onClick={onOpenList}
              data-testid="shop-list-open"
              className="flex min-h-14 w-full items-center gap-3 rounded-full bg-white/14 px-4 py-2 text-left ring-1 ring-white/25 transition-colors ring-inset hover:bg-white/22"
            >
              <ClipboardList className="text-turmeric size-5 shrink-0" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block text-sm leading-snug font-bold">{t('shopList.open')}</span>
                <span className="text-foreground/80 block text-xs leading-snug">
                  {t('shopList.openHint')}
                </span>
              </span>
            </button>
          )}
        </div>
      </div>

      <div className="bg-surface-subtle relative col-start-2 row-start-1 min-h-36 overflow-hidden lg:col-start-3 lg:ml-5 lg:min-h-60">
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
