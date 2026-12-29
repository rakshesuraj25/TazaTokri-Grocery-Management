import { api, privatePhoto } from '@/lib/api'
import { shrinkPhoto } from '@/lib/cropPhoto'
import type {
  RiderDay,
  DeliverCollectionInput,
  DeliveryAttempt,
  DeliveryOrder,
  DeliveryPerson,
  OtpIssueResponse,
  OtpVerifyResponse,
  StaffDeliveryBoardResponse,
} from './types'

/** Enough to see the bag and the door, and small: every delivery can have one. */
const BAG_PHOTO_SIDE = 1000

export const deliveryApi = {
  /** Staff / Owner: list delivery personnel and assign orders */
  listPeople: () => api.get<DeliveryPerson[]>('/api/delivery/people'),

  getStaffBoard: (params?: {
    date?: string
    stage?: string
    pincode?: string
    deliveryUserId?: number | string
    open?: boolean
  }) => {
    const qs = new URLSearchParams()
    if (params?.open) qs.set('open', 'true')
    if (params?.date) qs.set('date', params.date)
    if (params?.stage && params.stage !== 'ALL') qs.set('stage', params.stage)
    if (params?.pincode) qs.set('pincode', params.pincode)
    if (params?.deliveryUserId) qs.set('deliveryUserId', String(params.deliveryUserId))
    const query = qs.toString() ? `?${qs.toString()}` : ''
    return api.get<StaffDeliveryBoardResponse>(`/api/delivery/admin/board${query}`)
  },

  assignOrder: (orderId: number | string, deliveryUserId: number | string) =>
    api.post<DeliveryAttempt>(`/api/orders/${orderId}/assign`, {
      deliveryUserId: Number(deliveryUserId),
    }),

  unassignOrder: (orderId: number | string, note?: string) =>
    api.post<DeliveryAttempt>(`/api/orders/${orderId}/unassign`, { note }),

  returnToStore: (orderId: number | string, note?: string) =>
    api.post<DeliveryAttempt>(`/api/orders/${orderId}/return-to-store`, { note }),

  listOrderDeliveries: (orderId: number | string) =>
    api.get<DeliveryAttempt[]>(`/api/orders/${orderId}/deliveries`),

  /** Delivery role: own assigned orders */
  listMyOrders: () => api.get<DeliveryOrder[]>('/api/delivery/orders'),
  myDay: () => api.get<RiderDay>('/api/delivery/my-day'),

  startDelivery: (orderId: number | string) =>
    api.post<DeliveryAttempt>(`/api/delivery/orders/${orderId}/start`),

  issueOtp: (orderId: number | string) =>
    api.post<OtpIssueResponse>(`/api/delivery/orders/${orderId}/otp/issue`),

  verifyOtp: (orderId: number | string, otp: string) =>
    api.post<OtpVerifyResponse>(`/api/delivery/orders/${orderId}/otp/verify`, { otp }),

  manualOtpOverride: (orderId: number | string, reason: string) =>
    api.post<OtpVerifyResponse>(`/api/delivery/orders/${orderId}/otp/manual-override`, {
      reason,
    }),

  sendBagPhoto: async (orderId: number | string, photo: File) => {
    const form = new FormData()
    form.append('file', await shrinkPhoto(photo, BAG_PHOTO_SIDE), 'bag.jpg')
    return api.post<void>(`/api/delivery/orders/${orderId}/proof`, form)
  },

  /** Needs a login, so it comes as an address on this device. */
  bagPhoto: (orderId: number | string, evidenceId: number | string) =>
    privatePhoto(`/api/orders/${orderId}/delivery-evidence/${evidenceId}/photo`),

  markDelivered: (orderId: number | string, body?: DeliverCollectionInput) =>
    api.post<DeliveryAttempt>(`/api/delivery/orders/${orderId}/deliver`, body ?? {}),

  markFailed: (orderId: number | string, reason: string) =>
    api.post<DeliveryAttempt>(`/api/delivery/orders/${orderId}/fail`, { reason }),
}
