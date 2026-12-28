import { useEffect } from 'react'

/** The screen stays on while somebody cooks from it: their hands are wet, and they cannot unlock the phone. */
export function useStayAwake() {
  useEffect(() => {
    let lock: { release: () => Promise<void> } | undefined
    let isOver = false
    const keep = () => {
      if (document.hidden) return
      // The phone lets go by itself when somebody looks at another app, so it is asked again after that.
      navigator.wakeLock
        ?.request('screen')
        .then((got) => {
          if (isOver) void got.release()
          else lock = got
        })
        .catch(() => undefined)
    }
    keep()
    document.addEventListener('visibilitychange', keep)
    return () => {
      isOver = true
      document.removeEventListener('visibilitychange', keep)
      void lock?.release().catch(() => undefined)
    }
  }, [])
}
