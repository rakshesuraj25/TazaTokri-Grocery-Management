import { useEffect, useRef, type RefObject } from 'react'

/** People who asked for less movement, or to save mobile data, see photos that stay. */
function wantsStillPhotos(): boolean {
  if (typeof IntersectionObserver === 'undefined' || typeof window.matchMedia !== 'function')
    return true
  const network = (navigator as { connection?: { saveData?: boolean } }).connection
  return Boolean(network?.saveData) || window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Calls `next` again and again, so that photos pass by; `null` when there is nothing to pass. It waits while the photos
 * are off the screen or in a hidden tab, and while somebody points at them.
 */
export function usePassingPhotos(
  row: RefObject<HTMLElement | null>,
  next: (() => void) | null,
  everyMs: number,
) {
  const latest = useRef(next)
  useEffect(() => {
    latest.current = next
  })
  const moving = next !== null

  useEffect(() => {
    const el = row.current
    if (!el || !moving || wantsStillPhotos()) return
    let onScreen = false
    const watcher = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting
    })
    watcher.observe(el)
    const timer = setInterval(() => {
      if (onScreen && !document.hidden && !el.matches(':hover, :focus-within')) latest.current?.()
    }, everyMs)
    return () => {
      watcher.disconnect()
      clearInterval(timer)
    }
  }, [row, moving, everyMs])
}
