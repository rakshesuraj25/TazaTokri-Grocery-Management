import { api } from '@/lib/api'
import type {
  Category,
  CreateVegetableRequest,
  PublicVegetable,
  StaffCatalogItem,
  UpdateVegetableRequest,
  VegetableResponse,
} from './types'

export const catalogApi = {
  /** Public catalog (no auth required) */
  listPublicVegetables: () =>
    api.get<PublicVegetable[]>('/api/public/vegetables', { public: true }),

  /** Phase 5.5: ids of vegetables selling clearly more this week than usual (public) */
  trending: () => api.get<number[]>('/api/public/vegetables/trending', { public: true }),

  /** Phase 5.3: up to 4 vegetable ids often bought with these (public, ids only) */
  boughtTogether: (ids: number[]) =>
    api.get<number[]>(`/api/public/vegetables/together?ids=${ids.join(',')}`, { public: true }),

  /** Staff / Owner categories */
  listCategories: () => api.get<Category[]>('/api/categories'),
  createCategory: (body: { name: string }) => api.post<Category>('/api/categories', body),

  /** Staff / Owner vegetables */
  listVegetables: () => api.get<VegetableResponse[]>('/api/vegetables'),
  getVegetable: (id: number | string) => api.get<VegetableResponse>(`/api/vegetables/${id}`),
  createVegetable: (body: CreateVegetableRequest) =>
    api.post<VegetableResponse>('/api/vegetables', body),
  updateVegetable: (id: number | string, body: UpdateVegetableRequest) =>
    api.put<VegetableResponse>(`/api/vegetables/${id}`, body),
  /** The shop's own photo; it takes the place of the last one and customers see it at once. */
  savePhoto: (id: number, photo: Blob) => {
    const form = new FormData()
    form.append('photo', photo, 'vegetable.jpg')
    return api.post<VegetableResponse>(`/api/vegetables/${id}/photo`, form)
  },
  removePhoto: (id: number) => api.delete<VegetableResponse>(`/api/vegetables/${id}/photo`),
  setAvailability: (id: number | string, value: boolean) =>
    api.patch<VegetableResponse>(`/api/vegetables/${id}/availability?value=${value}`),
  setActive: (id: number | string, value: boolean) =>
    api.patch<VegetableResponse>(`/api/vegetables/${id}/active?value=${value}`),

  /**
   * Combined staff catalog (vegetables + current price + stock in one call).
   */
  listStaffCatalog: () => api.get<StaffCatalogItem[]>('/api/staff/catalog'),
}
