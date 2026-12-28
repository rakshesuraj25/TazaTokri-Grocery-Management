import { useEffect, useState } from 'react'

const STEP = 12
const TOP = 120

/** Somebody moves down the page and wants to see it. False again at the top, and when they come back up. */
export function useReadingDown(): boolean {
  const [isDown, setIsDown] = useState(false)
  useEffect(() => {
    let last = window.scrollY
    const onScroll = () => {
      const now = window.scrollY
      if (Math.abs(now - last) < STEP) return
      setIsDown(now > last && now > TOP)
      last = now
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  return isDown
}
