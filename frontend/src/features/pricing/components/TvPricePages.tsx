import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { VegetableImage } from '@/components/VegetableImage'
import type { PublicVegetable } from '@/features/catalog/types'
import { useVegetableName } from '@/hooks/useVegetableName'
import { getCategoryTheme } from '@/lib/categoryTheme'
import { translateCategory } from '@/lib/i18nFormatters'
import { PAGE_MS, buildBoardPages, formatBoardPrice, type TvLayout } from '../priceBoard'

interface TvPricePagesProps {
  items: PublicVegetable[]
  layout: TvLayout
  /** Phase 5.5: ids to mark as trending this week. */
  trending?: ReadonlySet<number>
}

/** Full-screen pages of prices that change by themselves. Sizes are in design pixels (`--u`). */
export function TvPricePages({ items, layout, trending }: TvPricePagesProps) {
  const { t } = useTranslation()
  const { name, subtitle } = useVegetableName()
  const { columns, rows } = layout
  const pages = useMemo(() => buildBoardPages(items, columns * rows), [items, columns, rows])
  const [turn, setTurn] = useState(0)

  useEffect(() => {
    if (pages.length < 2) return
    const timer = setInterval(() => setTurn((n) => n + 1), PAGE_MS)
    return () => clearInterval(timer)
  }, [pages.length])

  const current = turn % pages.length
  const page = pages[current]
  if (!page) return null

  const grid: CSSProperties = {
    gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
    gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
  }

  return (
    <section data-testid="tv-price-page" className="flex min-h-0 flex-1 flex-col">
      <h2 className="font-display mb-[calc(var(--u)*16)] flex items-center gap-[calc(var(--u)*16)] text-[length:calc(var(--u)*48)] leading-tight font-extrabold text-amber-300">
        <span
          aria-hidden
          className={`size-[calc(var(--u)*22)] rounded-full ${getCategoryTheme(page.category).barClass}`}
        />
        {translateCategory(page.category, t)}
        {page.parts > 1 && (
          <span className="text-[length:calc(var(--u)*32)] text-white/70">
            {page.part}/{page.parts}
          </span>
        )}
      </h2>

      <ul
        className="grid min-h-0 flex-1 gap-x-[calc(var(--u)*28)] gap-y-[calc(var(--u)*12)]"
        style={grid}
      >
        {page.items.map((veg) => (
          <li
            key={veg.id}
            className="flex min-w-0 items-center gap-[calc(var(--u)*16)] rounded-[calc(var(--u)*16)] border border-white/15 bg-white/5 px-[calc(var(--u)*16)]"
          >
            <div className="w-[calc(var(--u)*88)] shrink-0">
              <VegetableImage
                nameEn={veg.nameEn}
                imageUrl={veg.imageUrl}
                category={veg.category}
                alt=""
                size="card"
                priority
                className="border-white/20"
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[length:calc(var(--u)*32)] leading-tight font-semibold break-words">
                {name(veg)}
                {trending?.has(veg.id) && (
                  <span className="ml-[calc(var(--u)*10)] inline-block rounded-full bg-amber-300/20 px-[calc(var(--u)*10)] align-middle text-[length:calc(var(--u)*18)] font-bold text-amber-200">
                    {t('trending.tag')}
                  </span>
                )}
              </p>
              {subtitle(veg) && (
                <p className="text-[length:calc(var(--u)*20)] leading-tight break-words text-white/70">
                  {subtitle(veg)}
                </p>
              )}
            </div>
            <p className="money-num font-display shrink-0 text-right text-[length:calc(var(--u)*46)] leading-none font-extrabold text-emerald-300">
              {formatBoardPrice(veg.pricePerUnit!)}
              <span className="mt-[calc(var(--u)*6)] block text-[length:calc(var(--u)*22)] font-normal text-white/75">
                / {t(`units.${veg.baseUnit}`, { defaultValue: veg.baseUnit })}
              </span>
            </p>
          </li>
        ))}
      </ul>

      {pages.length > 1 && (
        <div
          aria-hidden
          className="mt-[calc(var(--u)*16)] flex justify-center gap-[calc(var(--u)*12)]"
        >
          {pages.map((p, i) => (
            <span
              key={`${p.category}-${p.part}`}
              className={`size-[calc(var(--u)*14)] rounded-full ${i === current ? 'bg-amber-300' : 'bg-white/25'}`}
            />
          ))}
        </div>
      )}
    </section>
  )
}
