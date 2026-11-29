import { api } from '@/lib/api'
import type { StoreSettings, UpdateStoreSettingsRequest } from './types'

export const storeSettingsApi = {
  get: () => api.get<StoreSettings>('/api/owner/settings'),
  getPublic: () => api.get<StoreSettings>('/api/public/store-settings'),
  update: (body: UpdateStoreSettingsRequest) => api.put<StoreSettings>('/api/owner/settings', body),
}
