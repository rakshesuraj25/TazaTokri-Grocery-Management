import type { TFunction } from 'i18next'
import { fmtDayMonth } from '@/lib/dates'
import { formatPrice } from '@/lib/money'
import type { DailyPriceLine } from './dailyPrices'

/** What customers pay in the city: a price somebody saw with its day, or our estimate, which says "about". */
export function cityText(
  line: Pick<DailyPriceLine, 'citySells' | 'citySeenOn'> | undefined,
  t: TFunction,
  key = 'dailyPrices.city',
): string {
  if (line?.citySells == null) return ''
  const price = formatPrice(line.citySells)
  return line.citySeenOn
    ? t(`${key}Seen`, { price, day: fmtDayMonth(line.citySeenOn) })
    : t(`${key}About`, { price })
}
