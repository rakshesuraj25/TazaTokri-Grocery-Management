import type { BaseUnit } from '@/features/catalog/types'
export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'PLACED'
  | 'CONFIRMED'
  | 'PACKED'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED'

export type OrderPaymentStatus = 'PENDING' | 'SUCCESS' | 'FAILED' | 'CANCELLED' | 'REFUNDED'

export type OrderDeliveryStatus =
  'PENDING' | 'ASSIGNED' | 'OUT_FOR_DELIVERY' | 'DELIVERED' | 'FAILED' | 'RETURNED_TO_SHOP'

export interface OrderHistoryEntry {
  id: number | string
  orderId: number | string
  dailyToken?: string | null
  dimension: 'ORDER' | 'PAYMENT' | 'DELIVERY' | string
  previousStatus?: string | null
  newStatus: string
  actorUserId?: number | null
  actorPhone?: string | null
  actorRole?: string | null
  reason?: string | null
  createdAt: string
}

export type OrderPaymentMethod = 'COD' | 'ONLINE'

export interface PlaceOrderItemInput {
  vegetableId: number | string
  unitId: number | string
  /** 1..20 */
  count: number
}

export interface PlaceOrderComboInput {
  comboId: number | string
  /** 1..10 */
  count: number
}

/** What the customer wants when a vegetable is not there. */
export type IfUnavailable = 'REMOVE' | 'CALL' | 'REPLACE'

/** What the shop does as long as the customer has not chosen. */
export const DEFAULT_IF_UNAVAILABLE: IfUnavailable = 'REMOVE'

export interface PlaceOrderRequest {
  clientRef: string
  addressId: number | string
  paymentMethod: OrderPaymentMethod
  items: PlaceOrderItemInput[]
  combos?: PlaceOrderComboInput[]
  redeemPoints?: number
  promoCode?: string
  ifUnavailable?: IfUnavailable
}

export interface OrderItemResponse {
  vegetableId: number | string
  vegetableName: string
  quantity: string | number
  unitPrice: string | number
  estimatedLineTotal: string | number
  actualQuantity: string | number | null
  finalLineTotal: string | number | null
  /** Unit that quantity and actualQuantity are measured in. Missing on responses from older servers. */
  baseUnit?: BaseUnit | null
  /** Set when this item is packed in place of another vegetable of the order. */
  replacesVegetableId?: number | string | null
}

export interface OrderResponse {
  id: number | string
  status: OrderStatus
  paymentMethod: OrderPaymentMethod
  deliveryDate: string
  deliveryAddress: string
  deliveryPincode: string
  deliveryInstructions?: string | null
  subtotal: string | number
  deliveryFee: string | number
  estimatedTotal: string | number
  finalTotal: string | number | null
  createdAt: string
  items: OrderItemResponse[]
  tokenDate?: string | null
  tokenNumber?: number | null
  dailyToken?: string | null
  paymentStatus?: OrderPaymentStatus | null
  deliveryStatus?: OrderDeliveryStatus | null
  /** Staff only: has the shop checked the customer's phone number? */
  phoneChecked?: boolean | null
  ifUnavailable?: IfUnavailable | null
}

export interface PackOrderItemInput {
  vegetableId: number | string
  actualQuantity: string
}

export interface PackOrderRequest {
  items: PackOrderItemInput[]
}

export interface ReplaceItemInput {
  id: number | string
  /** The vegetable that is not there. */
  missingId: number | string
  /** The one packed instead. */
  vegetableId: number | string
  quantity: string
}

export interface PaymentInitResponse {
  orderId: number | string
  keyId: string
  razorpayOrderId: string
  amountPaise: number
  currency: string
}

export interface VerifyPaymentRequest {
  razorpayOrderId: string
  razorpayPaymentId: string
  razorpaySignature: string
}
