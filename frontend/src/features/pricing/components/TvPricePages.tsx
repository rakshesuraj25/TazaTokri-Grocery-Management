import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import type { PublicVegetable } from '@/features/catalog/types'
import { translateCategory } from '@/lib/i18nFormatters'
import { cn } from '@/lib/utils'
import { PAGE_MS, boardColour, buildBoardPages, fitPage, type TvLayout } from '../priceBoard'
import { BoardItem } from './BoardItem'

interface TvPricePagesProps {
  items: PublicVegetable[]
  layout: TvLayout
  /** Phase 5.5: ids to mark as trending this week. */
  trending?: ReadonlySet<number>
}

const CONTROL =
  'touch-target inline-flex items-center justify-center rounded-full border border-white/25 bg-white/7 text-white transition-colors hover:bg-white/20'

/**
 * Full-screen pages of prices that change by themselves. Somebody standing at the board can stop it, go on or go
 * straight to one kind of vegetable. Sizes are in design pixels (`--u`).
 */
export function TvPricePages({ items, layout, trending }: TvPricePagesProps) {
  const { t } = useTranslation()
  const { columns, rows } = layout
  const pages = useMemo(() => buildBoardPages(items, columns * rows), [items, columns, rows])
  const [turn, setTurn] = useState(0)
  const [paused, setPaused] = useState(false)
  const several = pages.length > 1
  const current = pages.length ? ((turn % pages.length) + pages.length) % pages.length : 0

  useEffect(() => {
    if (!several || paused) return
    const timer = setTimeout(() => setTurn((n) => n + 1), PAGE_MS)
    return () => clearTimeout(timer)
  }, [several, paused, turn])

  const page = pages[current]
  if (!page) return null

  const firstPages = pages.flatMap((p, i) => (p.part === 1 ? [{ page: p, index: i }] : []))
  const fit = fitPage(layout, page.items.length)
  const grid = {
    '--u': `${fit.unit}px`,
    '--photo': fit.photo,
    gridTemplateColumns: `repeat(${fit.columns}, minmax(0, 1fr))`,
    gridTemplateRows: `repeat(${fit.rows}, minmax(0, 1fr))`,
  } as CSSProperties

  return (
    <section
      data-testid="tv-price-page"
      className="flex min-h-0 flex-1 flex-col gap-[calc(var(--u)*16)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display flex items-center gap-[calc(var(--u)*16)] text-[length:calc(var(--u)*46)] leading-tight font-extrabold text-amber-300">
          <span
            aria-hidden
            className={`size-[calc(var(--u)*22)] rounded-full ${boardColour(page.category)}`}
          />
          {translateCategory(page.category, t)}
          {page.parts > 1 && (
            <span className="text-[length:calc(var(--u)*32)] text-white/70">
              {page.part}/{page.parts}
            </span>
          )}
        </h2>
        {several && (
          <div className="flex flex-wrap items-center gap-2">
            {firstPages.length > 1 &&
              firstPages.map(({ page: first, index }) => (
                <button
                  key={first.category}
                  type="button"
                  aria-pressed={first.category === page.category}
                  onClick={() => setTurn(index)}
                  className={cn(
                    CONTROL,
                    'gap-2 px-3.5 text-sm font-semibold',
                    first.category === page.category && 'border-amber-300 bg-amber-300/20',
                  )}
                >
                  <span
                    aria-hidden
                    className={`size-2.5 rounded-full ${boardColour(first.category)}`}
                  />
                  {translateCategory(first.category, t)}
                </button>
              ))}
            <button
              type="button"
              className={CONTROL}
              aria-label={t('staff.pricing.boardBack')}
              onClick={() => setTurn(current + pages.length - 1)}
            >
              <ChevronLeft className="size-5" aria-hidden />
            </button>
            <button
              type="button"
              className={CONTROL}
              aria-label={t(paused ? 'staff.pricing.boardPlay' : 'staff.pricing.boardPause')}
              onClick={() => setPaused((p) => !p)}
            >
              {paused ? (
                <Play className="size-5" aria-hidden />
              ) : (
                <Pause className="size-5" aria-hidden />
              )}
            </button>
            <button
              type="button"
              className={CONTROL}
              aria-label={t('staff.pricing.boardNext')}
              onClick={() => setTurn(current + 1)}
            >
              <ChevronRight className="size-5" aria-hidden />
            </button>
          </div>
        )}
      </div>

      <ul
        key={`${page.category}-${page.part}`}
        className="grid min-h-0 flex-1 gap-x-[calc(var(--u)*24)] gap-y-[calc(var(--u)*12)]"
        style={grid}
      >
        {page.items.map((veg, i) => (
          <BoardItem key={veg.id} veg={veg} trending={trending?.has(veg.id)} order={i} />
        ))}
      </ul>

      {several && (
        <div aria-hidden className="flex gap-[calc(var(--u)*8)]">
          {pages.map((p, i) => (
            <span
              key={`${p.category}-${p.part}`}
              className="h-[calc(var(--u)*8)] flex-1 overflow-hidden rounded-full bg-white/15"
            >
              {i <= current && (
                <span
                  key={turn}
                  className={cn(
                    'block h-full rounded-full bg-amber-300',
                    i === current && 'board-progress',
                  )}
                  style={
                    i === current
                      ? {
                          animationDuration: `${PAGE_MS}ms`,
                          animationPlayState: paused ? 'paused' : 'running',
                        }
                      : undefined
                  }
                />
              )}
            </span>
          ))}
        </div>
      )}
    </section>
  )
}
