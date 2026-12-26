import type { TFunction } from 'i18next'
import i18n from '@/i18n'
import { toApiError } from './api'
import { dec, formatQty, type Decimalish } from './money'

export function activeIntlLocale(): 'en-IN' | 'mr-IN' | 'hi-IN' {
  const lang = (i18n.resolvedLanguage || i18n.language || 'en').split('-')[0]
  if (lang === 'mr') return 'mr-IN'
  if (lang === 'hi') return 'hi-IN'
  return 'en-IN'
}

export function formatLocaleNumber(
  value: number | string | null | undefined,
  options?: Intl.NumberFormatOptions,
): string {
  const n = Number(value ?? 0)
  if (!Number.isFinite(n)) return '0'
  return new Intl.NumberFormat(activeIntlLocale(), options).format(n)
}

export function formatLocalePercent(value: number | string | null | undefined): string {
  const n = Number(value ?? 0)
  if (!Number.isFinite(n)) return '0%'
  return `${new Intl.NumberFormat(activeIntlLocale(), { maximumFractionDigits: 1 }).format(n)}%`
}

const CATEGORY_KEY_MAP: Record<string, string> = {
  'everyday vegetables': 'categories.everydayVegetables',
  'roots & tubers': 'categories.rootsTubers',
  'leafy greens': 'categories.leafyGreens',
  'gourds & beans': 'categories.gourdsBeans',
  'exotic & salad': 'categories.exoticSalad',
  'herbs & aromatics': 'categories.herbsAromatics',
  'fruits & seasonals': 'categories.fruitsSeasonals',
  'seasonal & fruits': 'categories.fruitsSeasonals',
  all: 'common.all',
}

export function translateCategory(category: string | null | undefined, t: TFunction): string {
  if (!category) return ''
  const key = CATEGORY_KEY_MAP[category.trim().toLowerCase()]
  return key ? t(key) : category
}

const UNIT_KEY_MAP: Record<string, string> = {
  kg: 'units.KG',
  gram: 'units.GRAM',
  g: 'units.GRAM',
  bunch: 'units.BUNCH',
  bunches: 'units.BUNCH',
  piece: 'units.PIECE',
  pieces: 'units.PIECE',
  litre: 'units.LITRE',
  l: 'units.LITRE',
}

export function translateUnit(unit: string | null | undefined, t: TFunction): string {
  if (!unit) return ''
  const key = UNIT_KEY_MAP[unit.trim().toLowerCase()]
  return key ? t(key) : unit
}

/**
 * A pack label in the active language when it is just a number and a known unit,
 * e.g. "1kg" -> "1 किग्रॅ". Labels the owner typed freely ("Small bag") stay as they are.
 */
export function translatePackLabel(label: string | null | undefined, t: TFunction): string {
  if (!label) return ''
  const match = /^\s*(\d+(?:\.\d+)?)\s*([a-zA-Z]+)\s*$/.exec(label)
  if (!match || !UNIT_KEY_MAP[match[2].toLowerCase()]) return label
  const unit = translateUnit(match[2], t)
  // English already reads fine as the owner typed it ("1kg", "1 piece"), so only other scripts change.
  if (/^[a-zA-Z .]*$/.test(unit)) return label
  return `${match[1]}\u00A0${unit}`
}

/**
 * A quantity with its unit in the active language, e.g. "1.5 kg", "2 जुडी".
 * A non-breaking space keeps the number and unit on one line when text wraps.
 * Falls back to the bare number when the unit is unknown (older API responses).
 */
export function formatQtyWithUnit(
  quantity: Decimalish | null | undefined,
  unit: string | null | undefined,
  t: TFunction,
  decimals = 3,
): string {
  const label = translateUnit(unit, t)
  const qty = formatQty(quantity, decimals)
  return label ? `${qty}\u00A0${label}` : qty
}

/** Forecast day counts are estimates: show whole days ("270"), never "2545.5". */
export function formatDays(days: Decimalish | null | undefined): string {
  if (days === null || days === undefined || days === '') return ''
  return formatQty(days, 0)
}

/** How long stock lasts, in words. Beyond three months the exact number means nothing for vegetables. */
export function formatDaysOfStock(days: Decimalish, t: TFunction): string {
  const exact = dec(days).toNumber()
  if (exact > 90) return t('insights.daysOfStockMany')
  if (exact > 0 && exact < 1) return t('insights.daysOfStockUnderOne')
  return t('insights.daysOfStock', { count: Math.round(exact) })
}

const PAYMENT_METHOD_KEY_MAP: Record<string, string> = {
  CASH: 'enums.paymentMethod.CASH',
  UPI: 'enums.paymentMethod.UPI',
  UPI_QR: 'enums.paymentMethod.UPI_QR',
  ONLINE: 'enums.paymentMethod.ONLINE',
  COD: 'enums.paymentMethod.COD',
  RAZORPAY: 'enums.paymentMethod.RAZORPAY',
  BANK_TRANSFER: 'enums.paymentMethod.BANK_TRANSFER',
  OTHER: 'enums.paymentMethod.OTHER',
}

/** A clock time from the shop settings ("18:00") the way people say it: "6 PM", "संध्याकाळी ६", "शाम 6 बजे". */
export function formatClock(hhmm: string, t: TFunction): string {
  const [hour, minute] = hhmm.split(':').map(Number)
  if (hour === undefined || Number.isNaN(hour)) return hhmm
  const part = hour < 12 ? 'morning' : hour < 16 ? 'afternoon' : hour < 20 ? 'evening' : 'night'
  const minutes = minute ? `:${formatLocaleNumber(minute, { minimumIntegerDigits: 2 })}` : ''
  const time = `${formatLocaleNumber(hour % 12 || 12)}${minutes}`
  return t(`common.clock.${part}`, { time })
}

export function translatePaymentMethod(method: string | null | undefined, t: TFunction): string {
  if (!method) return ''
  const norm = method.trim().toUpperCase()
  const key = PAYMENT_METHOD_KEY_MAP[norm]
  return key ? t(key) : method
}

const PAYMENT_STATUS_KEY_MAP: Record<string, string> = {
  PENDING: 'enums.paymentStatus.PENDING',
  SUCCESS: 'enums.paymentStatus.SUCCESS',
  PAID: 'enums.paymentStatus.PAID',
  FAILED: 'enums.paymentStatus.FAILED',
  CANCELLED: 'enums.paymentStatus.CANCELLED',
  REFUNDED: 'enums.paymentStatus.REFUNDED',
  PARTIALLY_PAID: 'enums.paymentStatus.PARTIALLY_PAID',
  UNPAID: 'enums.paymentStatus.UNPAID',
  EXPIRED: 'enums.paymentStatus.EXPIRED',
  COD_DUE: 'enums.paymentStatus.COD_DUE',
}

export function translatePaymentStatus(status: string | null | undefined, t: TFunction): string {
  if (!status) return ''
  const norm = status.trim().toUpperCase()
  const key = PAYMENT_STATUS_KEY_MAP[norm]
  return key ? t(key) : status.replaceAll('_', ' ')
}

const DELIVERY_STATUS_KEY_MAP: Record<string, string> = {
  PENDING: 'enums.deliveryStatus.PENDING',
  READY_FOR_DELIVERY: 'delivery.stage.READY_FOR_DELIVERY',
  ASSIGNED: 'delivery.stage.ASSIGNED',
  OUT_FOR_DELIVERY: 'delivery.stage.OUT_FOR_DELIVERY',
  DELIVERED: 'delivery.stage.DELIVERED',
  FAILED: 'delivery.stage.FAILED',
  RETURNED_TO_STORE: 'delivery.stage.RETURNED_TO_STORE',
  // Orders say SHOP, delivery attempts say STORE; both mean the same thing.
  RETURNED_TO_SHOP: 'delivery.stage.RETURNED_TO_STORE',
  CANCELLED: 'delivery.stage.CANCELLED',
}

export function translateDeliveryStatus(status: string | null | undefined, t: TFunction): string {
  if (!status) return ''
  const norm = status.trim().toUpperCase()
  const key = DELIVERY_STATUS_KEY_MAP[norm]
  return key ? t(key) : status.replaceAll('_', ' ')
}

const PAYMENT_CHANNEL_KEY_MAP: Record<string, string> = {
  'shop cash (pos)': 'channels.shopCashPos',
  'shop upi (pos)': 'channels.shopUpiPos',
  'online (razorpay)': 'channels.onlineRazorpay',
  'delivery cod cash': 'channels.deliveryCodCash',
  'delivery upi qr': 'channels.deliveryUpiQr',
}

export function translatePaymentChannelLabel(
  label: string | null | undefined,
  t: TFunction,
): string {
  if (!label) return ''
  const key = PAYMENT_CHANNEL_KEY_MAP[label.trim().toLowerCase()]
  return key ? t(key) : label
}

const SUPPLIER_TYPE_KEY_MAP: Record<string, string> = {
  FARMER: 'suppliers.typeFarmer',
  WHOLESALE_MARKET: 'suppliers.typeWholesale',
  OTHER: 'suppliers.typeOther',
}

export function translateSupplierType(type: string | null | undefined, t: TFunction): string {
  if (!type) return ''
  const key = SUPPLIER_TYPE_KEY_MAP[type.trim().toUpperCase()]
  return key ? t(key) : type.replaceAll('_', ' ')
}

const KNOWN_BACKEND_ERRORS: [RegExp, string][] = [
  [/^Network error$/i, 'errors.network'],
  [/^Invalid credentials$/i, 'auth.invalidCredentials'],
  [/^Authentication required$/i, 'errors.unauthorized'],
  [/^You do not have permission$/i, 'errors.forbidden'],
  [/^Access denied$/i, 'errors.forbidden'],
  [/^Forbidden$/i, 'errors.forbidden'],
  [/^Resource not found$/i, 'errors.notFound'],
  [/^An unexpected server error occurred/i, 'errors.serverError'],
]

export function translateApiErrorMessage(err: unknown, t: TFunction): string {
  const apiErr = toApiError(err)
  if (apiErr.status === 0) return t('errors.network')
  if (apiErr.status === 401 && (!apiErr.message || apiErr.message === 'HTTP 401')) {
    return t('errors.unauthorized')
  }
  if (apiErr.status === 403 && (!apiErr.message || apiErr.message === 'HTTP 403')) {
    return t('errors.forbidden')
  }
  for (const [pattern, key] of KNOWN_BACKEND_ERRORS) {
    if (pattern.test(apiErr.message)) return t(key)
  }
  return apiErr.message
}
