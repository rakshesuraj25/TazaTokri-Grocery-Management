import { useCallback, useSyncExternalStore } from 'react'

/** Whether the screen fits a CSS media query now; follows a turned phone or a resized window. */
export function useMediaQuery(query: string): boolean {
  const canAsk = typeof window.matchMedia === 'function'
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (!canAsk) return () => {}
      const list = window.matchMedia(query)
      list.addEventListener('change', onChange)
      return () => list.removeEventListener('change', onChange)
    },
    [canAsk, query],
  )
  return useSyncExternalStore(subscribe, () => canAsk && window.matchMedia(query).matches)
}
