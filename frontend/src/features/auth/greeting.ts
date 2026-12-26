import type { TFunction } from 'i18next'
import { dayPart, deviceZone } from '@/lib/dayPart'

/** "Suraj" of "Suraj Rakshe": how the shop speaks to somebody. */
export function firstName(fullName?: string | null): string | undefined {
  return fullName?.trim().split(/\s+/)[0] || undefined
}

/** "Good evening, Suraj": by the person's own clock, with the first name when we know it. */
export function greetingFor(
  t: TFunction,
  fullName?: string | null,
  now?: Date,
  zone: string = deviceZone(),
): string {
  const name = firstName(fullName)
  const part = dayPart(now, zone)
  return name ? t(`greeting.${part}`, { name }) : t(`greeting.guest.${part}`)
}
