import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { SectionHeader } from '@/components/SectionHeader'
import { cn } from '@/lib/utils'

export interface SliderProps {
  /**
   * The grid classes that give the cards their width (they look at the `@container` around the line), and the room at
   * the sides where a shelf needs its own.
   */
  columns: string
  /** The round vegetable that rolls along below the cards. */
  rolls?: 'tomato' | 'lemon'
  children: ReactNode[]
}

export interface ShelfProps extends SliderProps {
  title: string
  subtitle?: string
  /** How many there are, beside the title. */
  count?: number
  /** Button on the right of the title. */
  action?: ReactNode
  className?: string
  'data-testid'?: string
}

/** Cards in one line under a title. */
export function Shelf({
  title,
  subtitle,
  count,
  action,
  className,
  'data-testid': testId,
  ...slider
}: ShelfProps) {
  return (
    <section data-testid={testId} className={cn('@container min-w-0 space-y-2.5', className)}>
      <SectionHeader title={title} subtitle={subtitle} count={count} action={action} />
      <Slider {...slider} />
    </section>
  )
}

/** Cards in one line. It slides with a finger, or with the arrows at its ends; below it a tomato rolls along. */
export function Slider({ columns, rolls = 'tomato', children }: SliderProps) {
  const { t } = useTranslation()
  const line = useRef<HTMLDivElement>(null)
  const roller = useRef<HTMLSpanElement>(null)
  const [canSlide, setCanSlide] = useState({ back: false, on: false })

  const measure = useCallback(() => {
    const el = line.current
    if (!el) return
    const back = el.scrollLeft > 8
    const on = el.scrollLeft + el.clientWidth < el.scrollWidth - 8
    const slid = el.scrollLeft / Math.max(1, el.scrollWidth - el.clientWidth)
    roller.current?.style.setProperty('--slid', slid.toFixed(3))
    setCanSlide((was) => (was.back === back && was.on === on ? was : { back, on }))
  }, [])

  useEffect(() => {
    if (!line.current || typeof ResizeObserver === 'undefined') return
    const watcher = new ResizeObserver(measure)
    watcher.observe(line.current)
    return () => watcher.disconnect()
  }, [measure, children.length])

  const slide = (direction: 1 | -1) =>
    line.current?.scrollBy({ left: direction * line.current.clientWidth * 0.8, behavior: 'smooth' })

  return (
    <div>
      <div className="relative">
        <div
          ref={line}
          onScroll={measure}
          className={cn(
            'grid grid-flow-col gap-2.5 @lg:gap-3',
            'no-scrollbar -mx-3 snap-x scroll-px-3 overflow-x-auto px-3 pt-0.5 pb-2 *:snap-start sm:mx-0 sm:scroll-px-0 sm:px-0',
            columns,
          )}
        >
          {children}
        </div>
        {(
          [
            [-1, ChevronLeft, t('shop.slideBack'), canSlide.back, '-left-1 2xl:-left-3'],
            [1, ChevronRight, t('shop.slideOn'), canSlide.on, '-right-1 2xl:-right-3'],
          ] as const
        ).map(
          ([direction, Icon, label, isPossible, place]) =>
            isPossible && (
              <button
                key={label}
                type="button"
                onClick={() => slide(direction)}
                aria-label={label}
                title={label}
                className={cn(
                  'animate-fade-in bg-primary text-primary-foreground ring-background hover:bg-deep-green absolute top-1/2 z-10 flex size-12 -translate-y-1/2 items-center justify-center rounded-full shadow-lg ring-4 transition-[scale,background-color] hover:scale-110 active:scale-95 pointer-coarse:hidden',
                  place,
                )}
              >
                <Icon className="size-6" strokeWidth={2.75} aria-hidden />
              </button>
            ),
        )}
      </div>
      {/* How far the shelf is, and that it goes on. The turns fit the way: it rolls, it does not slip. */}
      <span
        ref={roller}
        aria-hidden
        className={cn('mx-auto mt-1 block h-5 w-28', !(canSlide.back || canSlide.on) && 'hidden')}
      >
        <span className="bg-border relative top-4.5 block h-0.5 rounded-full">
          <span className="bg-primary block h-full origin-left scale-x-(--slid,0) rounded-full" />
        </span>
        <img
          src={`/friends/${rolls}.webp`}
          alt=""
          className="relative -top-0.5 size-5 translate-x-[calc(var(--slid,0)*5.75rem)] rotate-[calc(var(--slid,0)*527deg)] object-contain"
        />
      </span>
    </div>
  )
}
