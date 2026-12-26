import { useEffect, useState } from 'react'
import { dayPart, type DayPart } from '@/lib/dayPart'

/** The part of the day. A page that stays open, like the owner's dashboard, changes along with it. */
export function useDayPart(zone?: string): DayPart {
  const [part, setPart] = useState(() => dayPart(new Date(), zone))
  useEffect(() => {
    const timer = setInterval(() => setPart(dayPart(new Date(), zone)), 60_000)
    return () => clearInterval(timer)
  }, [zone])
  return part
}
