import { useTranslation } from 'react-i18next'
import { ClipboardList, Clock } from 'lucide-react'
import { Toran } from '@/components/brand/Toran'
import { WarliScene } from '@/components/brand/WarliScene'
import { GreetingLine } from '@/features/auth/components/Greeting'
import { deliveryDayText, nextDelivery } from '@/features/settings/deliveryDay'
import { usePublicStoreSettings } from '@/features/settings/hooks'
import { festivalOn } from '@/features/story/festivals'
import { useDayPart } from '@/hooks/useDayPart'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { todayIST } from '@/lib/dates'
import { cn } from '@/lib/utils'
import type { PublicVegetable } from '../types'
import { FreeDeliverySign } from './FreeDeliverySign'
import { GreetingFriends } from './GreetingFriends'

/**
 * The shop's welcome: our vegetables greet, and the way from the sheti to the ghar is painted below them. On a phone it
 * stays low, so the first vegetables are close.
 */
export function ShopHero({
  onOpenList,
  friends = [],
  onPickFriend,
}: {
  onOpenList?: () => void
  /** The vegetables that greet, in this order. */
  friends?: PublicVegetable[]
  onPickFriend?: (vegetable: PublicVegetable) => void
}) {
  const { t } = useTranslation()
  const { settings } = usePublicStoreSettings()
  const part = useDayPart()
  const festival = festivalOn(todayIST())
  const isSameDay = nextDelivery(settings).isToday
  const isTablet = useMediaQuery('(min-width: 640px)')
  const isPc = useMediaQuery('(min-width: 1024px)')

  return (
    // `dark`: light words on the peacock card, also when the rest of the page is light.
    <section
      data-eyes-follow
      className={cn(
        'dark on-green bg-background relative isolate grid grid-cols-[minmax(0,1fr)_6.5rem] overflow-hidden rounded-2xl shadow-[var(--shadow-floating)] sm:grid-cols-[minmax(0,1fr)_15rem] lg:grid-cols-[minmax(0,1.2fr)_minmax(16rem,0.8fr)_minmax(17rem,0.9fr)]',
        // Room for the flowers over the door.
        festival && 'pt-8',
      )}
    >
      {festival && <Toran className="absolute inset-x-0 top-0" />}
      <div className="min-w-0 space-y-1.5 px-4 pt-3 sm:p-6 sm:pb-2">
        <GreetingLine className="[&_span_span]:text-foreground/80">
          {t(part === 'morning' && !isSameDay ? 'greeting.cook.tomorrow' : `greeting.cook.${part}`)}
        </GreetingLine>
        <h1 className="font-display text-[1.75rem] leading-[1.1] text-balance sm:text-5xl xl:text-[3.25rem]">
          {t(festival ? `story.festival.${festival}` : 'shop.editorialHeroTitle')}
        </h1>
        <p className="text-foreground/85 text-sm max-sm:sr-only sm:text-base">
          {t('shop.hero.subtitle')}
        </p>
      </div>

      <div className="relative col-start-2 row-start-1 min-h-24 lg:row-span-2 lg:min-h-56">
        {friends.length > 0 && (
          <GreetingFriends
            vegetables={friends}
            places={isPc ? 3 : isTablet ? 2 : 1}
            withPrices
            onPick={onPickFriend}
          />
        )}
      </div>

      <div className="text-foreground/90 col-span-2 px-4 pt-1 pb-2 sm:px-6 lg:col-span-1 lg:col-start-1 lg:self-end lg:pb-6">
        <WarliScene />
      </div>

      <div className="bg-surface-subtle col-span-2 grid min-w-0 gap-2 p-2.5 sm:grid-cols-2 sm:items-center sm:gap-4 sm:px-6 sm:py-4 lg:col-span-1 lg:col-start-3 lg:row-span-2 lg:row-start-1 lg:grid-cols-1 lg:content-center lg:px-5">
        <FreeDeliverySign />
        <div className="space-y-2">
          <p className="flex items-start gap-2 text-sm">
            <Clock className="text-primary mt-0.5 size-4 shrink-0" aria-hidden />
            <span>{deliveryDayText(settings, t)}</span>
          </p>
          {onOpenList && (
            <button
              type="button"
              onClick={onOpenList}
              data-testid="shop-list-open"
              className="bg-secondary border-input flex min-h-12 w-full items-center gap-3 rounded-lg border px-3.5 py-1.5 text-left transition-[filter] hover:brightness-110"
            >
              <ClipboardList className="text-primary size-5 shrink-0" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block text-sm leading-snug font-bold">{t('shopList.open')}</span>
                <span className="text-foreground/80 block text-xs leading-snug max-sm:sr-only">
                  {t('shopList.openHint')}
                </span>
              </span>
            </button>
          )}
        </div>
      </div>
    </section>
  )
}
