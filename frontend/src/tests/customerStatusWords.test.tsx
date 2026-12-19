import { afterEach, describe, expect, it } from 'vitest'
import i18n from '@/i18n'
import { formatAddressWithPincode } from '@/lib/address'
import { translateDeliveryStatus, translatePaymentStatus } from '@/lib/i18nFormatters'
import {
  customerDeliveryLabel,
  customerPaymentLabel,
} from '@/features/orders/customerStatusLabels'
import type {
  OrderDeliveryStatus,
  OrderPaymentMethod,
  OrderPaymentStatus,
  OrderStatus,
} from '@/features/orders/types'

// Records (not arrays) so TypeScript fails here when a new status is added without a label.
const PAYMENT: Record<OrderPaymentStatus, true> = {
  PENDING: true,
  SUCCESS: true,
  FAILED: true,
  CANCELLED: true,
  REFUNDED: true,
}
const DELIVERY: Record<OrderDeliveryStatus, true> = {
  PENDING: true,
  ASSIGNED: true,
  OUT_FOR_DELIVERY: true,
  DELIVERED: true,
  FAILED: true,
  RETURNED_TO_SHOP: true,
}

function order(
  status: OrderStatus,
  paymentMethod: OrderPaymentMethod,
  paymentStatus: OrderPaymentStatus,
  deliveryStatus: OrderDeliveryStatus = 'PENDING',
) {
  return { status, paymentMethod, paymentStatus, deliveryStatus }
}

afterEach(async () => {
  await i18n.changeLanguage('en')
})

describe('customer payment wording', () => {
  it.each([
    ['COD not paid yet', order('CONFIRMED', 'COD', 'PENDING'), 'Pay on delivery'],
    ['paid', order('CONFIRMED', 'ONLINE', 'SUCCESS'), 'Paid'],
    ['online payment failed', order('PENDING_PAYMENT', 'ONLINE', 'FAILED'), 'Payment failed'],
    ['paid then cancelled', order('CANCELLED', 'ONLINE', 'SUCCESS'), 'Refund in progress'],
    ['refunded', order('CANCELLED', 'ONLINE', 'REFUNDED'), 'Refunded'],
    ['online not paid yet', order('PENDING_PAYMENT', 'ONLINE', 'PENDING'), null],
    ['COD cancelled', order('CANCELLED', 'COD', 'CANCELLED'), null],
    ['failed then cancelled', order('CANCELLED', 'ONLINE', 'FAILED'), null],
  ])('%s', (_name, o, expected) => {
    expect(customerPaymentLabel(o, i18n.t)).toBe(expected)
  })
})

describe('customer delivery wording', () => {
  it.each([
    ['ASSIGNED', 'PACKED', 'Rider assigned'],
    ['FAILED', 'PACKED', 'Could not deliver'],
    ['RETURNED_TO_SHOP', 'PACKED', 'Back at the shop'],
    ['PENDING', 'CONFIRMED', null],
    ['OUT_FOR_DELIVERY', 'OUT_FOR_DELIVERY', null],
    ['DELIVERED', 'DELIVERED', null],
    ['ASSIGNED', 'CANCELLED', null],
  ] as const)('%s on a %s order', (delivery, status, expected) => {
    expect(customerDeliveryLabel(order(status, 'COD', 'PENDING', delivery), i18n.t)).toBe(expected)
  })
})

describe('no raw codes in any language', () => {
  it.each(['en', 'mr', 'hi'])('%s', async (lang) => {
    await i18n.changeLanguage(lang)
    const labels = [
      ...Object.keys(PAYMENT).map((s) => translatePaymentStatus(s, i18n.t)),
      ...Object.keys(DELIVERY).map((s) => translateDeliveryStatus(s, i18n.t)),
      customerPaymentLabel(order('PLACED', 'COD', 'PENDING'), i18n.t),
      customerPaymentLabel(order('PLACED', 'ONLINE', 'SUCCESS'), i18n.t),
      customerPaymentLabel(order('PENDING_PAYMENT', 'ONLINE', 'FAILED'), i18n.t),
      customerPaymentLabel(order('CANCELLED', 'ONLINE', 'SUCCESS'), i18n.t),
      customerPaymentLabel(order('CANCELLED', 'ONLINE', 'REFUNDED'), i18n.t),
      customerDeliveryLabel(order('PACKED', 'COD', 'PENDING', 'ASSIGNED'), i18n.t),
      customerDeliveryLabel(order('PACKED', 'COD', 'PENDING', 'FAILED'), i18n.t),
      customerDeliveryLabel(order('PACKED', 'COD', 'PENDING', 'RETURNED_TO_SHOP'), i18n.t),
    ]
    for (const label of labels) {
      expect(label).toBeTruthy()
      // Neither an ALL-CAPS code nor an untranslated "orders.customer..." key.
      expect(label).not.toMatch(/^[A-Z_ ]+$|\w\.\w/)
      if (lang !== 'en') expect(label).toMatch(/[\u0900-\u097F]/)
    }
  })
})

describe('formatAddressWithPincode', () => {
  it.each([
    ['Flat 12, Kothrud, 411038', '411038', 'Flat 12, Kothrud, 411038'],
    ['Flat 12, Kothrud', '411038', 'Flat 12, Kothrud, 411038'],
    ['Meter 94110380, Kothrud', '411038', 'Meter 94110380, Kothrud, 411038'],
    ['Flat 12, Kothrud', null, 'Flat 12, Kothrud'],
    [null, '411038', '411038'],
  ])('%s + %s', (address, pincode, expected) => {
    expect(formatAddressWithPincode(address, pincode)).toBe(expected)
  })
})
