import { api } from '@/lib/api'
import { authApi } from '@/features/auth/api'
import type { RegisterRequest } from '@/features/auth/types'
import type { CreateAddressRequest, CustomerAddress, TeamMember } from './types'

export const usersApi = {
  listAddresses: () => api.get<CustomerAddress[]>('/api/customer/addresses'),
  createAddress: (body: CreateAddressRequest) =>
    api.post<CustomerAddress>('/api/customer/addresses', body),
  updateAddress: (id: number | string, body: CreateAddressRequest) =>
    api.put<CustomerAddress>(`/api/customer/addresses/${id}`, body),
  makeDefaultAddress: (id: number | string) =>
    api.put<CustomerAddress>(`/api/customer/addresses/${id}/default`),
  removeAddress: (id: number | string) => api.delete<void>(`/api/customer/addresses/${id}`),

  /** OWNER only — registers a new staff/delivery/owner/customer user */
  registerUser: (body: RegisterRequest) => authApi.register(body),

  /** OWNER only — owners, staff and riders, also those whose login is off */
  team: () => api.get<TeamMember[]>('/api/owner/team'),
  changeWorker: (id: number, body: Pick<TeamMember, 'fullName' | 'roles'>) =>
    api.put<TeamMember>(`/api/owner/team/${id}`, body),
  switchLogin: (id: number, on: boolean) =>
    api.put<TeamMember>(`/api/owner/team/${id}/login?on=${on}`),
}
