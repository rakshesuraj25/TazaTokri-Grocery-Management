import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { SectionHeader } from '@/components/SectionHeader'
import { cn } from '@/lib/utils'

export interface ShelfProps {
  title: string
  subtitle?: string
  /** How many there are, beside the title. */
  count?: number
  /** Button on the right of the title. */
  action?: ReactNode
  /** The grid classes that give the cards their width. The shelf itself is an `@container`. */
  columns: string
  children: ReactNode[]
  className?: string
  'data-testid'?: string
}

/** Cards in one line. It slides with a finger; with a mouse there are arrow buttons. */
export function Shelf({
  title,
  subtitle,
  count,
  action,
  columns,
  children,
  className,
  'data-testid': testId,
}: ShelfProps) {
  const { t } = useTranslation()
  const line = useRef<HTMLDivElement>(null)
  const [canSlide, setCanSlide] = useState({ back: false, on: false })

  const measure = useCallback(() => {
    const el = line.current
    if (!el) return
    const back = el.scrollLeft > 8
    const on = el.scrollLeft + el.clientWidth < el.scrollWidth - 8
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
    <section data-testid={testId} className={cn('@container min-w-0 space-y-2.5', className)}>
      <SectionHeader
        title={title}
        subtitle={subtitle}
        count={count}
        action={
          <div className="flex items-center gap-2">
            {action}
            {(canSlide.back || canSlide.on) && (
              <div className="flex gap-1 pointer-coarse:hidden">
                {(
                  [
                    [-1, ChevronLeft, t('shop.slideBack'), canSlide.back],
                    [1, ChevronRight, t('shop.slideOn'), canSlide.on],
                  ] as const
                ).map(([direction, Icon, label, enabled]) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => slide(direction)}
                    disabled={!enabled}
                    aria-label={label}
                    title={label}
                    className="border-border bg-card hover:border-primary/40 hover:text-primary inline-flex size-9 items-center justify-center rounded-full border transition-colors disabled:opacity-40"
                  >
                    <Icon className="size-4" aria-hidden />
                  </button>
                ))}
              </div>
            )}
          </div>
        }
      />
      <div
        ref={line}
        onScroll={measure}
        className={cn(
          'grid grid-flow-col gap-2.5 @lg:gap-3',
          columns,
          'no-scrollbar -mx-3 snap-x scroll-px-3 overflow-x-auto px-3 pt-0.5 pb-2 *:snap-start sm:mx-0 sm:scroll-px-0 sm:px-0',
        )}
      >
        {children}
      </div>
    </section>
  )
}
