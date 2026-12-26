import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'

export type LoyaltyTransactionType = 'EARN' | 'REDEEM' | 'REFUND_REVERSAL' | 'EXPIRY'

export interface LoyaltySettings {
  enabled: boolean
  pointsPer100Inr: number
  rupeesPerPoint: number
  minRedeemPoints: number
  maxRedeemPointsPerOrder: number
  expiryDays: number | null
}

export interface LoyaltyTx {
  id: number
  orderId: number | null
  type: LoyaltyTransactionType
  points: number
  rupeeValue: number
  description: string | null
  expiresAt: string | null
  createdAt: string
}

export interface CustomerLoyaltySummary {
  enabled: boolean
  balance: number
  pointsPer100Inr: number
  rupeesPerPoint: number
  minRedeemPoints: number
  maxRedeemPointsPerOrder: number
  expiryDays: number | null
  transactions: LoyaltyTx[]
}

export const DEFAULT_LOYALTY_SETTINGS: LoyaltySettings = {
  enabled: false,
  pointsPer100Inr: 5,
  rupeesPerPoint: 1,
  minRedeemPoints: 50,
  maxRedeemPointsPerOrder: 200,
  expiryDays: null,
}

const loyaltyKeys = {
  my: ['my', 'loyalty'] as const,
  ownerSettings: ['owner', 'loyalty', 'settings'] as const,
}

export const loyaltyApi = {
  getMyLoyalty: () => api.get<CustomerLoyaltySummary>('/api/my/loyalty'),
  getOwnerSettings: () => api.get<LoyaltySettings>('/api/owner/loyalty/settings'),
  updateOwnerSettings: (body: LoyaltySettings) =>
    api.put<LoyaltySettings>('/api/owner/loyalty/settings', body),
}

export function useMyLoyalty(enabled = true) {
  return useQuery({
    queryKey: loyaltyKeys.my,
    queryFn: () => loyaltyApi.getMyLoyalty(),
    enabled,
    retry: false,
  })
}

export function useOwnerLoyaltySettings() {
  return useQuery({
    queryKey: loyaltyKeys.ownerSettings,
    queryFn: () => loyaltyApi.getOwnerSettings(),
  })
}

export function useUpdateOwnerLoyaltySettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: LoyaltySettings) => loyaltyApi.updateOwnerSettings(body),
    onSuccess: (updated) => {
      qc.setQueryData(loyaltyKeys.ownerSettings, updated)
    },
  })
}
