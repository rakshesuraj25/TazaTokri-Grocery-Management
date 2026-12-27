import type Decimal from 'decimal.js'
import type { TFunction } from 'i18next'
import type { StoreRules } from '@/lib/businessRules'
import { formatPrice, subMoney } from '@/lib/money'

/** What the customer still has to add: first up to the smallest order, then up to free delivery. */
export function nextGoal(
  subtotal: Decimal,
  rules: StoreRules,
  t: TFunction,
): { text: string; percent: number } | null {
  const percentOf = (target: Decimal.Value) =>
    Math.min(100, subtotal.div(target).mul(100).toNumber())
  if (subtotal.lt(rules.minOrder)) {
    return {
      percent: percentOf(rules.minOrder),
      text: t('shop.minOrderHint', {
        amount: formatPrice(subMoney(rules.minOrder, subtotal)),
        min: formatPrice(rules.minOrder),
      }),
    }
  }
  if (subtotal.lt(rules.freeDeliveryAbove)) {
    return {
      percent: percentOf(rules.freeDeliveryAbove),
      text: t('shop.freeDeliveryHint', {
        amount: formatPrice(subMoney(rules.freeDeliveryAbove, subtotal)),
      }),
    }
  }
  return null
}
