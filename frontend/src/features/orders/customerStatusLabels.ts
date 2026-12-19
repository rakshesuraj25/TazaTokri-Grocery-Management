import type { TFunction } from 'i18next'
import type { OrderResponse } from './types'

type StatusFields = Pick<
  OrderResponse,
  'status' | 'paymentMethod' | 'paymentStatus' | 'deliveryStatus'
>

/**
 * Payment wording for the customer, or null when the order badge already says it all.
 * Needs the whole order: PENDING means "pay the rider" for COD but "not paid yet" for online,
 * and a paid order that was cancelled is waiting for its refund.
 */
export function customerPaymentLabel(order: StatusFields, t: TFunction): string | null {
  const cancelled = order.status === 'CANCELLED'
  switch (order.paymentStatus) {
    case 'SUCCESS':
      return cancelled
        ? t('orders.customerPayment.refundInProgress')
        : t('orders.customerPayment.paid')
    case 'REFUNDED':
      return t('orders.customerPayment.refunded')
    case 'FAILED':
      return cancelled ? null : t('orders.customerPayment.failed')
    case 'PENDING':
      return order.paymentMethod === 'COD' && !cancelled && order.status !== 'DELIVERED'
        ? t('orders.customerPayment.payOnDelivery')
        : null
    default:
      return null
  }
}

/** Delivery wording for the customer, only where it adds something to the order badge. */
export function customerDeliveryLabel(order: StatusFields, t: TFunction): string | null {
  if (order.status === 'CANCELLED' || order.status === 'DELIVERED') return null
  switch (order.deliveryStatus) {
    case 'ASSIGNED':
      return t('orders.customerDelivery.assigned')
    case 'FAILED':
      return t('orders.customerDelivery.failed')
    case 'RETURNED_TO_SHOP':
      return t('orders.customerDelivery.returnedToShop')
    default:
      return null
  }
}
