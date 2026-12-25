import { startTransition, useCallback, useEffect, useState } from 'react'
import { flushSync } from 'react-dom'

/** Old browsers (and unit tests) cannot tell when the end of a list comes into view: they get the whole list. */
const canWatchScroll = typeof IntersectionObserver !== 'undefined'

/** Phones show fewer cards at once and have slower processors, so they get half as many at a time. */
const isPhone = () => canWatchScroll && window.matchMedia('(max-width: 47.99rem)').matches

export interface ShowMore<T> {
  visible: T[]
  shown: number
  total: number
  hasMore: boolean
  showMore: () => void
}

/**
 * Draws a long list in steps instead of all at once, so a page opens fast. Pair it with <LoadMore>, which
 * asks for the next step when the reader nears the end.
 *
 * @param pageStep how many to add at a time on a tablet or PC
 * @param resetKey anything that describes the current search and filters; when it changes the list starts again
 */
export function useShowMore<T>(
  items: T[],
  pageStep = 24,
  resetKey: string | number | null = null,
): ShowMore<T> {
  const step = isPhone() ? Math.ceil(pageStep / 2) : pageStep
  const first = canWatchScroll ? step : Infinity
  const [limit, setLimit] = useState(first)
  const [seenKey, setSeenKey] = useState(resetKey)
  if (seenKey !== resetKey) {
    setSeenKey(resetKey)
    setLimit(first)
  }

  // Paper has no scrolling: print the complete list.
  useEffect(() => {
    const showAll = () => flushSync(() => setLimit(Infinity))
    window.addEventListener('beforeprint', showAll)
    return () => window.removeEventListener('beforeprint', showAll)
  }, [])

  // A transition: scrolling stays smooth while the next cards are being prepared.
  const showMore = useCallback(() => startTransition(() => setLimit((n) => n + step)), [step])
  const shown = Math.min(limit, items.length)
  return {
    visible: shown === items.length ? items : items.slice(0, shown),
    shown,
    total: items.length,
    hasMore: shown < items.length,
    showMore,
  }
}
