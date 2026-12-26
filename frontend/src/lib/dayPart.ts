import { formatInTimeZone } from 'date-fns-tz'

export type DayPart = 'morning' | 'afternoon' | 'evening' | 'night'

const SHOP_ZONE = 'Asia/Kolkata'

/** The time zone the phone or PC is set to, so somebody abroad is greeted by their own clock. */
export function deviceZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || SHOP_ZONE
}

/** The part of the day at the shop, or in another time zone. The morning starts at 3, when the market opens. */
export function dayPart(now: Date = new Date(), zone: string = SHOP_ZONE): DayPart {
  const hour = Number(formatInTimeZone(now, zone, 'H'))
  if (hour >= 3 && hour < 12) return 'morning'
  if (hour >= 12 && hour < 17) return 'afternoon'
  if (hour >= 17 && hour < 21) return 'evening'
  return 'night'
}
