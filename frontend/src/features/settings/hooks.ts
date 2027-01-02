import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { DEFAULT_STORE_RULES, type DeliveryHours } from '@/lib/businessRules'
import { storeSettingsApi } from './api'
import type { StoreSettings, UpdateStoreSettingsRequest } from './types'

const storeSettingsKeys = {
  owner: ['owner', 'settings'] as const,
  public: ['public', 'store-settings'] as const,
  changes: ['owner', 'setting-changes'] as const,
}

const DEFAULT_STORE_SETTINGS: StoreSettings = {
  pincodes: DEFAULT_STORE_RULES.pincodes ?? [],
  minOrder: DEFAULT_STORE_RULES.minOrder,
  deliveryFee: DEFAULT_STORE_RULES.deliveryFee,
  freeDeliveryAbove: DEFAULT_STORE_RULES.freeDeliveryAbove,
  cutoffTime: DEFAULT_STORE_RULES.cutoffTime,
  storeOpen: DEFAULT_STORE_RULES.storeOpen,
  onlinePaymentAvailable: false,
}

export function useStoreSettings() {
  return useQuery({
    queryKey: storeSettingsKeys.owner,
    queryFn: () => storeSettingsApi.get(),
  })
}

/** Who changed which setting, newest first. Always asked again: another card of the page may have saved just now. */
export function useSettingChanges() {
  return useQuery({
    queryKey: storeSettingsKeys.changes,
    queryFn: () => storeSettingsApi.changes(),
    staleTime: 0,
  })
}

export const publicStoreSettingsQuery = queryOptions({
  queryKey: storeSettingsKeys.public,
  queryFn: () => storeSettingsApi.getPublic(),
  staleTime: 5 * 60_000,
  retry: false,
})

export function usePublicStoreSettings() {
  const query = useQuery(publicStoreSettingsQuery)
  return {
    ...query,
    settings: query.data ?? DEFAULT_STORE_SETTINGS,
  }
}

export const useUpdateStoreSettings = () =>
  useSaveSettings((body: UpdateStoreSettingsRequest) => storeSettingsApi.update(body))

export const useUpdateDeliveryHours = () =>
  useSaveSettings((body: DeliveryHours) => storeSettingsApi.updateHours(body))

/** Both ways to save answer with all the settings. */
function useSaveSettings<T>(save: (body: T) => Promise<StoreSettings>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: save,
    onSuccess: (updated) => {
      qc.setQueryData(storeSettingsKeys.owner, updated)
      qc.setQueryData(storeSettingsKeys.public, updated)
      void qc.invalidateQueries({ queryKey: storeSettingsKeys.changes })
    },
  })
}
