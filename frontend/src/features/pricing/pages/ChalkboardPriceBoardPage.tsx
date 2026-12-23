import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Maximize, RefreshCw } from 'lucide-react'
import { Logo } from '@/components/Logo'
import { LanguageSwitcher } from '@/components/LanguageSwitcher'
import { VegetableImage } from '@/components/VegetableImage'
import { WeaveDivider } from '@/components/WeaveDivider'
import { getCategoryTheme } from '@/lib/categoryTheme'
import { translateCategory } from '@/lib/i18nFormatters'
import { catalogApi } from '@/features/catalog/api'
import { catalogKeys, useTrendingIds } from '@/features/catalog/hooks'
import { useVegetableName } from '@/hooks/useVegetableName'
import { fmtTime } from '@/lib/dates'
import { TvPricePages } from '../components/TvPricePages'
import {
  formatBoardPrice,
  groupForBoard,
  priceAge,
  useKeepScreenOn,
  useTvLayout,
} from '../priceBoard'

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
 * Public read-only price board (/display/prices) for the shop TV.
 * Prices refresh every 60 seconds. Nobody is at the TV to press "Try again", so when a refresh
 * fails it keeps today's last prices and keeps retrying by itself.
 */
export default function ChalkboardPriceBoardPage() {
  const { t } = useTranslation()
  const { name, subtitle } = useVegetableName()
  const trendingIds = useTrendingIds()
  const trending = useMemo(() => new Set(trendingIds.data ?? []), [trendingIds.data])
  const layout = useTvLayout()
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
  const grouped = useMemo(() => groupForBoard(items ?? []), [items])
  const age = items ? priceAge(catalog.dataUpdatedAt, now) : null
  const updatedAt = catalog.dataUpdatedAt ? fmtTime(new Date(catalog.dataUpdatedAt)) : null

  let message: string | null = null
  if (catalog.isPending) message = t('common.loading')
  else if (!items || age === 'expired') message = t('staff.pricing.boardAskForRates')
  else if (grouped.length === 0) message = t('staff.pricing.boardAllSoldOut')

  return (
    <div
      style={layout ? ({ '--u': `${layout.unit}px` } as CSSProperties) : undefined}
      className={`bg-[#122017] text-[#faf9f6] ${
        layout
          ? 'flex h-dvh flex-col overflow-hidden p-[calc(var(--u)*32)]'
          : 'min-h-screen p-5 sm:p-8'
      }`}
    >
      <div
        className={
          layout ? 'flex min-h-0 flex-1 flex-col gap-[calc(var(--u)*20)]' : 'mx-auto max-w-6xl space-y-6'
        }
      >
        <header
          className={`flex flex-wrap items-center justify-between gap-4 border-b border-white/15 ${
            layout ? 'pb-[calc(var(--u)*16)]' : 'pb-4'
          }`}
        >
          <div className="flex flex-wrap items-center gap-3">
            <Logo size="lg" showDevanagari wordmarkClassName="text-[#faf9f6]" />
            <span className="rounded-full border border-amber-300/40 bg-amber-300/15 px-3 py-1 text-xs font-bold text-amber-200">
              {t('staff.pricing.todaysRates', { defaultValue: "Today's Fresh Rates" })}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {age === 'old' && (
              <span
                role="status"
                className="rounded-full bg-amber-300 px-3 py-1 text-sm font-bold text-[#122017]"
              >
                {t('staff.pricing.boardPricesAsOf', { time: updatedAt })}
              </span>
            )}
            <LanguageSwitcher />
            {layout && document.fullscreenEnabled && !isFullscreen && (
              <button
                type="button"
                onClick={() => void document.documentElement.requestFullscreen().catch(() => {})}
                className="touch-target inline-flex items-center gap-2 rounded-full border border-white/30 px-3 text-sm font-semibold"
              >
                <Maximize className="size-4" aria-hidden />
                {t('staff.pricing.boardFullScreen')}
              </button>
            )}
            <div className="flex items-center gap-2 text-xs text-white/75">
              <RefreshCw className="size-3.5" aria-hidden />
              <span>{updatedAt ?? t('common.loading')}</span>
            </div>
          </div>
        </header>
        {!layout && <WeaveDivider variant="chalkboard" />}

        {message ? (
          <p
            className={`font-display flex flex-1 items-center justify-center text-center font-bold ${
              layout ? 'text-[length:calc(var(--u)*64)]' : 'py-16 text-2xl'
            }`}
          >
            {message}
          </p>
        ) : layout ? (
          <TvPricePages items={items ?? []} layout={layout} trending={trending} />
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {grouped.map(([category, categoryItems]) => {
              const theme = getCategoryTheme(category)
              return (
                <section
                  key={category}
                  className="rounded-2xl border border-white/15 bg-white/5 p-5 shadow-lg"
                >
                  <h2 className="font-display mb-3 flex items-center gap-2 border-b border-dashed border-amber-300/35 pb-2 text-lg font-extrabold tracking-wide text-amber-300 uppercase">
                    <span aria-hidden className={`size-2.5 rounded-full ${theme.barClass}`} />
                    <span>{translateCategory(category, t)}</span>
                  </h2>
                  <ul className="divide-y divide-dashed divide-white/15">
                    {categoryItems.map((veg) => (
                      <li
                        key={veg.id}
                        className="flex items-center justify-between gap-3 py-2.5"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <VegetableImage
                            nameEn={veg.nameEn}
                            imageUrl={veg.imageUrl}
                            category={veg.category}
                            alt={name(veg)}
                            size="xs"
                            className="border-white/20"
                          />
                          <div className="min-w-0">
                            <p className="text-base leading-snug font-semibold break-words">
                              {name(veg)}
                              {trending.has(veg.id) && (
                                <span
                                  className="ml-2 inline-block rounded-full bg-amber-300/20 px-2 align-middle text-xs font-bold text-amber-200"
                                  data-testid={`trend-tag-${veg.id}`}
                                >
                                  {t('trending.tag')}
                                </span>
                              )}
                            </p>
                            {subtitle(veg) && (
                              <p className="text-xs text-white/65 break-words">{subtitle(veg)}</p>
                            )}
                          </div>
                        </div>
                        <span className="money-num font-display shrink-0 text-xl font-extrabold text-emerald-300">
                          {formatBoardPrice(veg.pricePerUnit!)}
                          <span className="text-xs font-normal text-white/70">
                            {' '}
                            / {t(`units.${veg.baseUnit}`, { defaultValue: veg.baseUnit })}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
