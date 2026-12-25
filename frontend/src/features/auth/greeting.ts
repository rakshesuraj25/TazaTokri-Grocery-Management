import type { TFunction } from 'i18next'
import { dayPart } from '@/lib/dayPart'

/** "Good morning, Suraj": by the time of day in India, with the first name when we know it. */
export function greetingFor(t: TFunction, fullName?: string | null, now?: Date): string {
  const name = fullName?.trim().split(/\s+/)[0]
  const part = dayPart(now)
  return name ? t(`greeting.${part}`, { name }) : t(`greeting.guest.${part}`)
}
