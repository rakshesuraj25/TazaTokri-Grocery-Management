import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { SectionHeader } from '@/components/SectionHeader'
import { cn } from '@/lib/utils'
import { SHOP_SHELF } from '../shopGrid'
import type { PublicVegetable } from '../types'
import { VegetableCard } from './VegetableCard'

interface ProductShelfProps {
  title: string
  vegetables: PublicVegetable[]
  /** Button on the right of the title. */
  action?: ReactNode
  /** Load the photos at once, for a shelf at the top of the page. */
  priority?: boolean
  className?: string
  'data-testid'?: string
}

/** A short list of products in one line. It slides with a finger; with a mouse there are arrow buttons. */
export function ProductShelf({
  title,
  vegetables,
  action,
  priority = false,
  className,
  'data-testid': testId,
}: ProductShelfProps) {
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
  }, [measure, vegetables.length])

  const slide = (direction: 1 | -1) =>
    line.current?.scrollBy({ left: direction * line.current.clientWidth * 0.8, behavior: 'smooth' })

  return (
    <section data-testid={testId} className={cn('@container min-w-0 space-y-2.5', className)}>
      <SectionHeader
        title={title}
        count={vegetables.length}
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
          SHOP_SHELF,
          'no-scrollbar -mx-3 snap-x scroll-px-3 overflow-x-auto px-3 pt-0.5 pb-2 sm:mx-0 sm:scroll-px-0 sm:px-0',
        )}
      >
        {vegetables.map((vegetable) => (
          <div key={vegetable.id} className="snap-start">
            <VegetableCard vegetable={vegetable} priority={priority} />
          </div>
        ))}
      </div>
    </section>
  )
}
