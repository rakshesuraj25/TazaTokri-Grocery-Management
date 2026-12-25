import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * The frame of every staff page: the same side spacing and gaps everywhere, and the full width of the
 * screen, so a big monitor shows more instead of empty margins.
 */
export function PageShell({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'mx-auto w-full max-w-[120rem] space-y-4 px-3 py-4 sm:px-4 lg:px-5 2xl:px-6',
        className,
      )}
    >
      {children}
    </div>
  )
}

/** Height of the bar at the top of every page (h-14). */
const TOP_BAR = 56

/**
 * Search and filters that stay under the top bar while the list below scrolls. Must sit directly inside
 * a PageShell: it reaches the page edges, so nothing shows through beside it.
 *
 * On a PC (xl) it is one line of fixed height, which is where a DataTable's column names stop (see
 * STICKY_HEAD in DataTable). Below that the search box is on top and the filters are one line under it
 * that slides sideways, so the bar never takes more than two lines of a phone.
 *
 * While it is held at the top it takes the colour of the section and a shadow, so the cards moving under it
 * are easy to tell apart from it.
 *
 * Typing a search or pressing a filter starts the list again, so its first row is brought back into view.
 */
export function StickyBar({
  search,
  children,
  className,
}: {
  search?: ReactNode
  children?: ReactNode
  className?: string
}) {
  const bar = useRef<HTMLDivElement>(null)
  const [isHeld, setIsHeld] = useState(false)

  // Held at the top = its first pixel is behind the line just below the top bar.
  useEffect(() => {
    if (!bar.current || typeof IntersectionObserver === 'undefined') return
    const watcher = new IntersectionObserver(
      ([entry]) =>
        entry && setIsHeld(entry.intersectionRatio < 1 && entry.boundingClientRect.top <= TOP_BAR),
      { rootMargin: `-${TOP_BAR + 1}px 0px 0px 0px`, threshold: [1] },
    )
    watcher.observe(bar.current)
    return () => watcher.disconnect()
  }, [])

  const backToListStart = () => {
    const list = bar.current?.nextElementSibling
    if (!bar.current || !list) return
    const hidden = bar.current.getBoundingClientRect().bottom - list.getBoundingClientRect().top
    if (hidden > 0) window.scrollBy({ top: -hidden - 8, behavior: 'instant' })
  }
  const onFilterPress = (event: MouseEvent<HTMLDivElement>) => {
    if ((event.target as Element).closest('button[aria-pressed]')) backToListStart()
  }

  return (
    <div
      ref={bar}
      onChange={backToListStart}
      onClick={onFilterPress}
      data-testid="sticky-bar"
      data-held={isHeld || undefined}
      className={cn(
        'bg-background data-held:bg-tone-light tall:sticky tall:top-14 tall:z-20 -mx-3 -mt-2 mb-2 flex flex-col gap-2 px-3 py-2 transition-[background-color,box-shadow] duration-200 data-held:shadow-[0_8px_16px_-10px_rgb(0_0_0/0.35)] print:hidden',
        'sm:-mx-4 sm:px-4 lg:-mx-5 lg:px-5 xl:h-15 xl:flex-row xl:items-center 2xl:-mx-6 2xl:px-6',
        className,
      )}
    >
      {search}
      {children && (
        <div
          className={cn(
            'no-scrollbar -mx-3 -my-1 flex items-center gap-2 overflow-x-auto px-3 py-1 sm:-mx-4 sm:px-4 lg:-mx-5 lg:px-5 xl:contents',
            'max-xl:[&>[role=group]]:shrink-0 max-xl:[&>[role=group]]:overflow-visible',
          )}
        >
          {children}
        </div>
      )}
    </div>
  )
}

/** Card grid that fits as many columns as the screen has room for. `min` is the narrowest a card may get. */
export function CardGrid({
  children,
  min = '18rem',
  className,
}: {
  children: ReactNode
  min?: string
  className?: string
}) {
  return (
    <div
      className={cn('grid gap-3', className)}
      style={{ gridTemplateColumns: `repeat(auto-fill, minmax(min(100%, ${min}), 1fr))` }}
    >
      {children}
    </div>
  )
}
