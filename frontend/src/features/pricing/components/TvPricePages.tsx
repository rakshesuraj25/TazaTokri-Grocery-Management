import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import type { PublicVegetable } from '@/features/catalog/types'
import { translateCategory } from '@/lib/i18nFormatters'
import { cn } from '@/lib/utils'
import {
  PAGE_MS,
  READ_MS,
  boardColour,
  buildBoardPages,
  fitPage,
  type TvLayout,
} from '../priceBoard'
import { BoardItem } from './BoardItem'

interface TvPricePagesProps {
  items: PublicVegetable[]
  layout: TvLayout
  /** Phase 5.5: ids to mark as trending this week. */
  trending?: ReadonlySet<number>
}

const CONTROL =
  'touch-target inline-flex items-center justify-center rounded-full border border-white/25 bg-white/7 text-white transition-colors hover:bg-white/20'

const KEYS: Record<string, (current: number, last: number) => number> = {
  ArrowDown: (current) => current + 1,
  PageDown: (current) => current + 1,
  ArrowUp: (current) => current - 1,
  PageUp: (current) => current - 1,
  Home: () => 0,
  End: (_, last) => last,
}

/**
 * Pages of prices below each other, each as high as the screen. The board scrolls to the next one by itself.
 * Somebody standing at it can scroll with the wheel, a finger or the keys, stop it, or go straight to one kind of
 * vegetable. Sizes are in design pixels (`--u`).
 */
export function TvPricePages({ items, layout, trending }: TvPricePagesProps) {
  const { t } = useTranslation()
  const { columns, rows } = layout
  const pages = useMemo(() => buildBoardPages(items, columns * rows), [items, columns, rows])
  const last = pages.length - 1
  const several = last > 0
  const area = useRef<HTMLDivElement>(null)
  const [seen, setSeen] = useState(0)
  const current = Math.min(seen, Math.max(last, 0))
  const [paused, setPaused] = useState(false)
  // How long this page stays; a new object starts the time again.
  const [stay, setStay] = useState({ ms: PAGE_MS, turn: 0 })
  const lastTouch = useRef(0)

  /** All pages are equally high, so the second one tells how far apart they are. */
  const step = () => (area.current?.children[1] as HTMLElement | undefined)?.offsetTop || 1
  const scrollToPage = (index: number) =>
    area.current?.scrollTo(0, ((index + pages.length) % pages.length) * step())

  /** Somebody is reading: the board waits longer before it goes on by itself. */
  const touched = () => {
    const now = Date.now()
    if (now - lastTouch.current < 1000) return
    lastTouch.current = now
    setStay(({ turn }) => ({ ms: READ_MS, turn: turn + 1 }))
  }
  const goTo = (index: number) => {
    touched()
    scrollToPage(index)
  }

  useEffect(() => {
    if (!several || paused) return
    const timer = setTimeout(() => {
      scrollToPage(current + 1)
      setStay(({ turn }) => ({ ms: PAGE_MS, turn: turn + 1 }))
    }, stay.ms)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [several, paused, current, stay])

  // Another screen size, such as full screen, makes the pages higher: stay on the same one.
  useEffect(() => {
    area.current?.scrollTo?.({ top: current * step(), behavior: 'instant' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout])

  // Wheel and keys work wherever the pointer is, because nobody aims at the middle of a board.
  useEffect(() => {
    if (!several) return
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey) return
      touched()
      if (!area.current?.contains(e.target as Node)) area.current?.scrollBy(0, e.deltaY)
    }
    const onKey = (e: KeyboardEvent) => {
      const next = KEYS[e.key]?.(current, last)
      if (next === undefined || e.ctrlKey || e.altKey || e.metaKey) return
      e.preventDefault()
      goTo(Math.min(last, Math.max(0, next)))
    }
    window.addEventListener('wheel', onWheel, { passive: true })
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('keydown', onKey)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [several, current, last])

  const page = pages[current]
  if (!page) return null

  const firstPages = pages.flatMap((p, i) => (p.part === 1 ? [{ page: p, index: i }] : []))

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
                  onClick={() => goTo(index)}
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
              onClick={() => goTo(current - 1)}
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
              onClick={() => goTo(current + 1)}
            >
              <ChevronRight className="size-5" aria-hidden />
            </button>
          </div>
        )}
      </div>

      <div
        ref={area}
        role="region"
        aria-label={t('staff.pricing.todaysRates')}
        tabIndex={0}
        onScroll={(e) => setSeen(Math.round(e.currentTarget.scrollTop / step()))}
        onTouchMove={touched}
        onPointerDown={touched}
        className="relative flex min-h-0 flex-1 [scrollbar-width:thin] [scrollbar-color:rgb(255_255_255/0.35)_transparent] flex-col gap-[calc(var(--u)*16)] overflow-y-auto overscroll-contain motion-safe:scroll-smooth"
      >
        {pages.map((p) => {
          const fit = fitPage(layout, p.items.length)
          return (
            <ul
              key={`${p.category}-${p.part}`}
              className="grid h-full shrink-0 gap-x-[calc(var(--u)*24)] gap-y-[calc(var(--u)*12)]"
              style={
                {
                  '--u': `${fit.unit}px`,
                  '--photo': fit.photo,
                  gridTemplateColumns: `repeat(${fit.columns}, minmax(0, 1fr))`,
                  gridTemplateRows: `repeat(${fit.rows}, minmax(0, 1fr))`,
                } as CSSProperties
              }
            >
              {p.items.map((veg, i) => (
                <BoardItem key={veg.id} veg={veg} trending={trending?.has(veg.id)} order={i} />
              ))}
            </ul>
          )
        })}
      </div>

      {several && (
        <div aria-hidden className="flex gap-[calc(var(--u)*8)]">
          {pages.map((p, i) => (
            <span
              key={`${p.category}-${p.part}`}
              className="h-[calc(var(--u)*8)] flex-1 overflow-hidden rounded-full bg-white/15"
            >
              {i <= current && (
                <span
                  key={`${current}-${stay.turn}`}
                  className={cn(
                    'block h-full rounded-full bg-amber-300',
                    i === current && 'board-progress',
                  )}
                  style={
                    i === current
                      ? {
                          animationDuration: `${stay.ms}ms`,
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
