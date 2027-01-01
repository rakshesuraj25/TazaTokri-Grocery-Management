import { api } from '@/lib/api'
import type {
  OrderResponse,
  OrderStatus,
  PackOrderRequest,
  PaymentInitResponse,
  PlaceOrderRequest,
  ReplaceItemInput,
  VerifyPaymentRequest,
} from './types'

export const ordersApi = {
  /** Customer order endpoints */
  placeCustomerOrder: (body: PlaceOrderRequest) =>
    api.post<OrderResponse>('/api/customer/orders', {
      ...body,
      addressId: Number(body.addressId),
      items: body.items.map((i) => ({
        vegetableId: Number(i.vegetableId),
        unitId: Number(i.unitId),
        count: i.count,
      })),
    }),

  /** Newest first. With words: only the orders with that vegetable or order number. */
  listCustomerOrders: (page = 0, words = '') => {
    const params = new URLSearchParams({ page: String(page) })
    if (words) params.set('q', words)
    return api.get<OrderResponse[]>(`/api/customer/orders?${params.toString()}`)
  },

  /** What this customer may still order with cash; null = no limit. */
  cashLimit: () => api.get<{ left: string | number | null }>('/api/customer/orders/cash-limit'),

  getCustomerOrder: (id: number | string) => api.get<OrderResponse>(`/api/customer/orders/${id}`),

  cancelCustomerOrder: (id: number | string, reason?: string) =>
    api.post<OrderResponse>(`/api/customer/orders/${id}/cancel`, reason ? { reason } : {}),

  startOnlinePayment: (orderId: number | string) =>
    api.post<PaymentInitResponse>(`/api/customer/orders/${orderId}/payment`),

  verifyOnlinePayment: (orderId: number | string, body: VerifyPaymentRequest) =>
    api.post<{ orderId: number; status: OrderStatus }>(
      `/api/customer/orders/${orderId}/payment/verify`,
      body,
    ),

  /** "Did my payment arrive?" The server asks Razorpay. */
  checkOnlinePayment: (orderId: number | string) =>
    api.post<{ orderId: number; status: OrderStatus }>(
      `/api/customer/orders/${orderId}/payment/check`,
    ),

  failOnlinePayment: (
    orderId: number | string,
    body: { razorpayOrderId: string; razorpayPaymentId?: string; reason?: string },
  ) =>
    api.post<{ orderId: number; status: OrderStatus }>(
      `/api/customer/orders/${orderId}/payment/fail`,
      body,
    ),

  /** The code the customer reads out to the rider: the same one until it runs out, or a `fresh` one. */
  deliveryCode: (orderId: number | string, fresh = false) =>
    api.post<{ orderId: number; otp: string; expiresAt: string; maxAttempts: number }>(
      `/api/customer/orders/${orderId}/delivery-otp${fresh ? '?fresh=true' : ''}`,
    ),

  /** Staff / Owner order endpoints */
  listStaffOrders: (
    params: { date?: string; status?: OrderStatus; token?: string; open?: boolean } = {},
  ) => {
    const qs = new URLSearchParams()
    if (params.date) qs.set('date', params.date)
    if (params.status) qs.set('status', params.status)
    if (params.token) qs.set('token', params.token)
    if (params.open) qs.set('open', 'true')
    const suffix = qs.toString() ? `?${qs.toString()}` : ''
    return api.get<OrderResponse[]>(`/api/orders${suffix}`)
  },

  getStaffOrder: (id: number | string) => api.get<OrderResponse>(`/api/orders/${id}`),

  confirmOrder: (id: number | string) => api.post<OrderResponse>(`/api/orders/${id}/confirm`),

  packOrder: (id: number | string, body: PackOrderRequest) =>
    api.post<OrderResponse>(`/api/orders/${id}/pack`, {
      items: body.items.map((i) => ({
        vegetableId: Number(i.vegetableId),
        actualQuantity: i.actualQuantity,
      })),
    }),

  replaceItem: ({ id, missingId, vegetableId, quantity }: ReplaceItemInput) =>
    api.post<OrderResponse>(`/api/orders/${id}/items/${missingId}/replacement`, {
      vegetableId: Number(vegetableId),
      quantity,
    }),

  undoReplaceItem: ({ id, missingId }: Pick<ReplaceItemInput, 'id' | 'missingId'>) =>
    api.delete<OrderResponse>(`/api/orders/${id}/items/${missingId}/replacement`),

  cancelStaffOrder: (id: number | string, reason: string) =>
    api.post<OrderResponse>(`/api/orders/${id}/cancel`, { reason }),
}
