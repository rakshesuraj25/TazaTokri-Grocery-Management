import type { TFunction } from 'i18next'
import type { DeliveryHours, StoreRules } from '@/lib/businessRules'
import { isSameDayDeliveryIST } from '@/lib/businessRules'
import { addDaysIST, currentMinutesIST, fmtDate, fmtDayMonth, todayIST } from '@/lib/dates'
import { formatClock } from '@/lib/i18nFormatters'

type Rules = Pick<StoreRules, 'cutoffTime' | 'deliveryHours'>

/** What the shop needs to pack before the morning round. The same number is in DeliveryHoursService. */
const PACKING_MINUTES = 120

export interface NextDelivery {
  isToday: boolean
  /** Null when the shop promises only the day. */
  from: string | null
  to: string | null
  /** The last moment to order for this round, when it is today and that moment is a fixed one. */
  orderBefore: string | null
}

const minutes = (time: string) => {
  const [hour, minute] = time.split(':').map(Number)
  return hour * 60 + minute
}

const roundsOf = (hours: DeliveryHours | null | undefined) => (hours?.shown ? hours : null)

/** The round an order placed now comes with. The server decides; this follows the same rule. */
export function nextDelivery(rules: Rules, now: Date = new Date()): NextDelivery {
  const isBeforeCutoff = isSameDayDeliveryIST(now, rules.cutoffTime)
  const hours = roundsOf(rules.deliveryHours)
  if (!hours)
    return {
      isToday: isBeforeCutoff,
      from: null,
      to: null,
      orderBefore: isBeforeCutoff ? rules.cutoffTime : null,
    }
  const morning = { from: hours.morningFrom, to: hours.morningTo, orderBefore: null }
  const time = currentMinutesIST(now)
  if (time < minutes(hours.morningFrom) - PACKING_MINUTES) return { isToday: true, ...morning }
  if (isBeforeCutoff && time < minutes(hours.eveningTo))
    return {
      isToday: true,
      from: hours.eveningFrom,
      to: hours.eveningTo,
      orderBefore:
        minutes(rules.cutoffTime) < minutes(hours.eveningTo) ? rules.cutoffTime : hours.eveningTo,
    }
  return { isToday: false, ...morning }
}

/** "5 PM to 8 PM", or an empty text when no hours were promised. */
export function hoursText(
  from: string | null | undefined,
  to: string | null | undefined,
  t: TFunction,
) {
  return from && to ? t('common.hours', { from: formatClock(from, t), to: formatClock(to, t) }) : ''
}

/** When an order placed now comes, in words for the customer. */
export function deliveryDayText(rules: Rules, t: TFunction): string {
  const next = nextDelivery(rules)
  const hours = hoursText(next.from, next.to, t)
  const day = fmtDayMonth(addDaysIST(todayIST(), 1))
  if (!next.isToday)
    return hours ? t('shop.comesTomorrowAt', { day, hours }) : t('shop.comesTomorrow', { day })
  if (!next.orderBefore) return t('shop.comesTodayAt', { hours })
  const time = formatClock(next.orderBefore, t)
  return hours ? t('shop.cutoffBeforeAt', { time, hours }) : t('shop.cutoffBefore', { time })
}

/** Both rounds of a day in words, for the policies. Empty when the hours are not shown. */
export function roundsText(rules: Rules, t: TFunction): string {
  const hours = roundsOf(rules.deliveryHours)
  if (!hours) return ''
  return t('common.andBoth', {
    first: hoursText(hours.morningFrom, hours.morningTo, t),
    second: hoursText(hours.eveningFrom, hours.eveningTo, t),
  })
}

/** The day of an order, with its hours when they were promised. */
export function deliveryWhen(
  order: { deliveryDate: string; deliveryFrom?: string | null; deliveryTo?: string | null },
  t: TFunction,
): string {
  return [fmtDate(order.deliveryDate), hoursText(order.deliveryFrom, order.deliveryTo, t)]
    .filter(Boolean)
    .join(', ')
}

/** "Delivery on 29 Dec 2026, 5 PM to 8 PM". */
export function deliveryOnText(order: Parameters<typeof deliveryWhen>[0], t: TFunction): string {
  const date = fmtDate(order.deliveryDate)
  const hours = hoursText(order.deliveryFrom, order.deliveryTo, t)
  return hours ? t('orders.deliveryDateAt', { date, hours }) : t('orders.deliveryDate', { date })
}

/** No time of a day lies before midnight, so with this last time every order comes the next day. */
export function isAlwaysNextDay(cutoffTime: string): boolean {
  return cutoffTime.trim() === '00:00'
}
