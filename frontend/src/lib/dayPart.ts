import { formatInTimeZone } from 'date-fns-tz'

export type DayPart = 'morning' | 'afternoon' | 'evening'

/** The part of the day in India. The shop's morning starts at 3, when the market opens. */
export function dayPart(now: Date = new Date()): DayPart {
  const hour = Number(formatInTimeZone(now, 'Asia/Kolkata', 'H'))
  if (hour >= 3 && hour < 12) return 'morning'
  if (hour >= 12 && hour < 17) return 'afternoon'
  return 'evening'
}
