import type { TFunction } from 'i18next'
import { dayPart, deviceZone } from '@/lib/dayPart'

/** "Good evening, Suraj": by the person's own clock, with the first name when we know it. */
export function greetingFor(
  t: TFunction,
  fullName?: string | null,
  now?: Date,
  zone: string = deviceZone(),
): string {
  const name = fullName?.trim().split(/\s+/)[0]
  const part = dayPart(now, zone)
  return name ? t(`greeting.${part}`, { name }) : t(`greeting.guest.${part}`)
}
