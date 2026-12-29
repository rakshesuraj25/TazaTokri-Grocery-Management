import type { DeliveryHours } from '@/lib/businessRules'

export interface StoreSettings {
  pincodes: string[]
  minOrder: number
  deliveryFee: number
  freeDeliveryAbove: number
  cutoffTime: string
  storeOpen: boolean
  onlinePaymentAvailable: boolean
  /** Missing while the server is older than the website. */
  deliveryHours?: DeliveryHours | null
}

export type UpdateStoreSettingsRequest = Omit<
  StoreSettings,
  'onlinePaymentAvailable' | 'deliveryHours'
>
