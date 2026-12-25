import { api } from '@/lib/api'
import type { MyPhoneCheck, PasswordCode, PasswordHelpRequest } from './types'

export const customerHelpApi = {
  passwordRequests: () => api.get<PasswordHelpRequest[]>('/api/owner/password-help'),
  makeCode: (id: number) => api.post<PasswordCode>(`/api/owner/password-help/${id}/code`),
  refuse: (id: number) => api.post<void>(`/api/owner/password-help/${id}/refuse`),
  confirmPhone: (body: { phone: string; code: string }) =>
    api.post<{ fullName: string; phone: string }>('/api/staff/phone-checks', body),
  myPhoneCheck: () => api.get<MyPhoneCheck>('/api/account/phone-check'),
}
