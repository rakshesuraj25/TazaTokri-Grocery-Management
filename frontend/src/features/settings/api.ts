import { api } from '@/lib/api'
import type { DeliveryHours } from '@/lib/businessRules'
import type { SettingChange, StoreSettings, UpdateStoreSettingsRequest } from './types'

export const storeSettingsApi = {
  changes: () => api.get<SettingChange[]>('/api/owner/setting-changes'),
  get: () => api.get<StoreSettings>('/api/owner/settings'),
  getPublic: () => api.get<StoreSettings>('/api/public/store-settings'),
  update: (body: UpdateStoreSettingsRequest) => api.put<StoreSettings>('/api/owner/settings', body),
  updateHours: (body: DeliveryHours) =>
    api.put<StoreSettings>('/api/owner/settings/delivery-hours', body),
}
