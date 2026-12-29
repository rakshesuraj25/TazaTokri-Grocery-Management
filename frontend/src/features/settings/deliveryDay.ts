import type { TFunction } from 'i18next'
import { isSameDayDeliveryIST } from '@/lib/businessRules'
import { addDaysIST, fmtDayMonth, todayIST } from '@/lib/dates'
import { formatClock } from '@/lib/i18nFormatters'

/** When an order placed now comes, in words for the customer. The server decides; this follows the same rule. */
export function deliveryDayText(cutoffTime: string, t: TFunction): string {
  return isSameDayDeliveryIST(new Date(), cutoffTime)
    ? t('shop.cutoffBefore', { time: formatClock(cutoffTime, t) })
    : t('shop.comesTomorrow', { day: fmtDayMonth(addDaysIST(todayIST(), 1)) })
}

/** No time of a day lies before midnight, so with this last time every order comes the next day. */
export function isAlwaysNextDay(cutoffTime: string): boolean {
  return cutoffTime.trim() === '00:00'
}
