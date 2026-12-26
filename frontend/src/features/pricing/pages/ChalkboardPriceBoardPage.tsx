import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Maximize, MonitorPlay, Search, ShoppingBasket } from 'lucide-react'
import { Logo } from '@/components/Logo'
import { LanguageSwitcher } from '@/components/LanguageSwitcher'
import { WorkHomeLink } from '@/features/auth/components/WorkHomeLink'
import { catalogApi } from '@/features/catalog/api'
import { catalogKeys, useTrendingIds } from '@/features/catalog/hooks'
import { usePublicStoreSettings } from '@/features/settings/hooks'
import { useShopWhatsApp } from '@/features/shop-contact/hooks'
import { fmtDate, fmtTime, todayIST } from '@/lib/dates'
import { formatPrice } from '@/lib/money'
import { BoardList } from '../components/BoardList'
import { TvPricePages } from '../components/TvPricePages'
import { priceAge, useBoardView, useKeepScreenOn, useTvLayout } from '../priceBoard'

const HEADER_BUTTON =
  'touch-target inline-flex items-center justify-center gap-2 rounded-full border border-white/30 px-3.5 text-sm font-semibold transition-colors hover:bg-white/15'
/** On a tablet the picture alone, so the head stays one line. */
const BUTTON_WORDS = 'max-lg:sr-only'

/** The current time, updated twice a minute so old prices are noticed without a refresh. */
function useNow(): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(timer)
  }, [])
  return now
}

function useIsFullscreen(): boolean {
  const [active, setActive] = useState(() => Boolean(document.fullscreenElement))
  useEffect(() => {
    const onChange = () => setActive(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])
  return active
}

/**
 * Public price board (/display/prices): pages that change by themselves for the shop TV, and one list with a
 * search box for phones and for looking something up.
 * Prices refresh every 60 seconds. Nobody is at the TV to press "Try again", so when a refresh
 * fails it keeps today's last prices and keeps retrying by itself.
 */
export default function ChalkboardPriceBoardPage() {
  const { t } = useTranslation()
  const trendingIds = useTrendingIds()
  const trending = useMemo(() => new Set(trendingIds.data ?? []), [trendingIds.data])
  const layout = useTvLayout()
  const [view, setView] = useBoardView()
  const { settings } = usePublicStoreSettings()
  const whatsapp = useShopWhatsApp()
  const now = useNow()
  const isFullscreen = useIsFullscreen()
  useKeepScreenOn(layout !== null)

  const catalog = useQuery({
    queryKey: [...catalogKeys.publicList(), 'display-board'],
    queryFn: () => catalogApi.listPublicVegetables(),
    refetchInterval: 60_000,
    // Keep trying even when the browser believes it is offline.
    networkMode: 'always',
  })

  const items = catalog.data
  const anythingToSell = items?.some((v) => v.inStock && v.pricePerUnit != null) ?? false
  const age = items ? priceAge(catalog.dataUpdatedAt, now) : null
  const updatedAt = catalog.dataUpdatedAt ? fmtTime(new Date(catalog.dataUpdatedAt)) : null

  let message: string | null = null
  if (catalog.isPending) message = t('common.loading')
  else if (!items || age === 'expired') message = t('staff.pricing.boardAskForRates')
  else if (!anythingToSell) message = t('staff.pricing.boardAllSoldOut')

  const paged = layout !== null && view === 'pages'
  const showTv = paged || message !== null ? layout : null
  const contactLine = whatsapp ? `WhatsApp ${whatsapp}` : null

  return (
    <div
      style={showTv ? ({ '--u': `${showTv.unit}px` } as CSSProperties) : undefined}
      className={`bg-[#122017] bg-[radial-gradient(circle_at_top_left,#1f3a29,transparent_55%)] text-[#faf9f6] ${
        showTv
          ? 'flex h-dvh flex-col gap-[calc(var(--u)*18)] overflow-hidden p-[calc(var(--u)*32)]'
          : 'min-h-screen space-y-4 p-4 sm:p-8'
      }`}
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-3">
        <div className="flex min-w-0 items-center gap-3">
          <Logo size="lg" showDevanagari className="shrink-0" wordmarkClassName="text-[#faf9f6]" />
          <div className="min-w-0">
            <h1 className="font-display text-lg leading-tight font-extrabold text-amber-200 sm:text-xl">
              {t('staff.pricing.todaysRates', { defaultValue: "Today's Fresh Rates" })}
            </h1>
            <p className="text-sm text-white/80">
              {fmtDate(todayIST())} · {fmtTime(new Date(now))}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {age === 'old' && (
            <span
              role="status"
              className="rounded-full bg-amber-300 px-3 py-1 text-sm font-bold text-[#122017]"
            >
              {t('staff.pricing.boardPricesAsOf', { time: updatedAt })}
            </span>
          )}
          {layout && !message && (
            <button
              type="button"
              onClick={() => setView(paged ? 'list' : 'pages')}
              className={HEADER_BUTTON}
            >
              {paged ? (
                <Search className="size-4" aria-hidden />
              ) : (
                <MonitorPlay className="size-4" aria-hidden />
              )}
              <span className={BUTTON_WORDS}>
                {t(paged ? 'staff.pricing.boardAsList' : 'staff.pricing.boardAsPages')}
              </span>
            </button>
          )}
          {paged && document.fullscreenEnabled && !isFullscreen && (
            <button
              type="button"
              onClick={() => void document.documentElement.requestFullscreen().catch(() => {})}
              className={HEADER_BUTTON}
            >
              <Maximize className="size-4" aria-hidden />
              <span className={BUTTON_WORDS}>{t('staff.pricing.boardFullScreen')}</span>
            </button>
          )}
          <LanguageSwitcher />
          {!isFullscreen && <WorkHomeLink />}
        </div>
      </header>

      {message ? (
        <p
          className={`font-display flex flex-1 items-center justify-center text-center font-bold ${
            showTv ? 'text-[length:calc(var(--u)*64)]' : 'py-16 text-2xl'
          }`}
        >
          {message}
        </p>
      ) : paged ? (
        <TvPricePages items={items ?? []} layout={layout} trending={trending} />
      ) : (
        <BoardList items={items ?? []} trending={trending} />
      )}

      <footer
        className={`flex flex-wrap items-center justify-center gap-x-6 gap-y-1 rounded-xl bg-white/10 px-4 py-2.5 text-center font-semibold ${
          showTv ? 'text-[length:calc(var(--u)*24)]' : 'text-sm'
        }`}
      >
        <span className="inline-flex items-center gap-2">
          <ShoppingBasket className="size-[1.1em] text-amber-300" aria-hidden />
          {t('pricePoster.orderAt', { site: window.location.host })}
        </span>
        {contactLine && <span>{contactLine}</span>}
        <span className="text-white/80">
          {t('shop.deliveryStripSummary', {
            min: formatPrice(settings.minOrder),
            free: formatPrice(settings.freeDeliveryAbove),
            fee: formatPrice(settings.deliveryFee),
          })}
        </span>
      </footer>
    </div>
  )
}
