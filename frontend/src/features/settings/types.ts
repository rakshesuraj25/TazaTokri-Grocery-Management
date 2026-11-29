export interface StoreSettings {
  pincodes: string[]
  minOrder: number
  deliveryFee: number
  freeDeliveryAbove: number
  cutoffTime: string
  storeOpen: boolean
  onlinePaymentAvailable: boolean
}

export type UpdateStoreSettingsRequest = Omit<StoreSettings, 'onlinePaymentAvailable'>
