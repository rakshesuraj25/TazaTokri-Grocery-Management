import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'

/** The owner's own limits. 0 and false mean "switched off". */
export interface ShopRules {
  keepKg: string | number
  keepBunch: string | number
  keepPiece: string | number
  useRealWastage: boolean
  /** The most a new customer may order with cash before the first delivery. */
  firstCashLimit: string | number
}

export const shopRulesApi = {
  get: () => api.get<ShopRules>('/api/owner/shop-rules'),
  save: (body: ShopRules) => api.put<ShopRules>('/api/owner/shop-rules', body),
}

const KEY = ['owner', 'shop-rules'] as const

export function useShopRules() {
  return useQuery({ queryKey: KEY, queryFn: shopRulesApi.get })
}

export function useSaveShopRules() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: shopRulesApi.save,
    onSuccess: (saved) => {
      qc.setQueryData(KEY, saved)
      // Online stock and suggested prices depend on these numbers.
      void qc.invalidateQueries({ queryKey: ['catalog'] })
      void qc.invalidateQueries({ queryKey: ['pricing'] })
    },
  })
}
