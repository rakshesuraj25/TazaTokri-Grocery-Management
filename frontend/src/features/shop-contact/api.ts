import { api } from '@/lib/api'
import type { ShopContact } from './types'

export const shopContactApi = {
  get: () => api.get<ShopContact>('/api/public/shop-contact', { public: true }),
  save: (body: ShopContact) => api.put<ShopContact>('/api/owner/shop-contact', body),
}
