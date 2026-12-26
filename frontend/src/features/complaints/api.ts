import { api, privatePhoto } from '@/lib/api'
import { shrinkPhoto } from '@/lib/cropPhoto'

export type ComplaintStatus = 'OPEN' | 'APPROVED' | 'REJECTED'

export interface Complaint {
  id: number
  orderId: number
  customerId: number
  customerName: string | null
  customerPhone: string | null
  status: ComplaintStatus
  description: string
  items: { vegetableId: number; vegetable: string; quantity: string | number; lineTotal: string | number }[]
  requestedAmount: string | number
  approvedAmount: string | number | null
  refundMethod: 'RAZORPAY' | 'UPI_MANUAL' | null
  /** Paid online: approving refunds through Razorpay. Otherwise the owner pays by UPI first. */
  paidOnline: boolean
  upiReference: string | null
  resolutionNote: string | null
  resolvedAt: string | null
  createdAt: string
}

export const complaintsApi = {
  submit: async (
    orderId: number | string,
    vegetableIds: (number | string)[],
    description: string,
    photo: File,
  ) => {
    const form = new FormData()
    vegetableIds.forEach((id) => form.append('vegetableIds', String(id)))
    form.append('description', description.trim())
    form.append('photo', await shrinkPhoto(photo), 'problem.jpg')
    return api.post<Complaint>(`/api/customer/orders/${orderId}/complaint`, form)
  },
  mine: (orderId: number | string) =>
    api.get<Complaint | undefined>(`/api/customer/orders/${orderId}/complaint`),
  list: (status?: ComplaintStatus) =>
    api.get<Complaint[]>(`/api/staff/complaints${status ? `?status=${status}` : ''}`),
  approve: (id: number, body: { amount: string; upiReference?: string; note?: string }) =>
    api.post<Complaint>(`/api/staff/complaints/${id}/approve`, body),
  reject: (id: number, note: string) => api.post<Complaint>(`/api/staff/complaints/${id}/reject`, { note }),
  shopPhotoUrl: (id: number) => privatePhoto(`/api/staff/complaints/${id}/photo`),
}
