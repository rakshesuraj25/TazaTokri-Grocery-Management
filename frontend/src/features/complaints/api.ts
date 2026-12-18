import { api } from '@/lib/api'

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

const BASE_URL = import.meta.env.VITE_API_URL ?? ''

/** Photos need the login token, so they are fetched and shown as a local object URL. */
async function photoUrl(path: string): Promise<string> {
  const token = localStorage.getItem('token')
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })
  if (!res.ok) throw new Error(`Photo could not be loaded (HTTP ${res.status})`)
  return URL.createObjectURL(await res.blob())
}

export const complaintsApi = {
  submit: (orderId: number | string, vegetableIds: (number | string)[], description: string, photo: File) => {
    const form = new FormData()
    vegetableIds.forEach((id) => form.append('vegetableIds', String(id)))
    form.append('description', description.trim())
    form.append('photo', photo)
    return api.post<Complaint>(`/api/customer/orders/${orderId}/complaint`, form)
  },
  mine: (orderId: number | string) =>
    api.get<Complaint | undefined>(`/api/customer/orders/${orderId}/complaint`),
  list: (status?: ComplaintStatus) =>
    api.get<Complaint[]>(`/api/staff/complaints${status ? `?status=${status}` : ''}`),
  approve: (id: number, body: { amount: string; upiReference?: string; note?: string }) =>
    api.post<Complaint>(`/api/staff/complaints/${id}/approve`, body),
  reject: (id: number, note: string) => api.post<Complaint>(`/api/staff/complaints/${id}/reject`, { note }),
  shopPhotoUrl: (id: number) => photoUrl(`/api/staff/complaints/${id}/photo`),
}
