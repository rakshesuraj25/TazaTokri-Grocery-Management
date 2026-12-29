import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { pricingKeys } from './hooks'

/** What another shop in the city asked for one unit, as the owner saw it. Counts for a week. */
export interface SeenPrice {
  vegetableId: number
  price: string | number
  seenOn: string
}

/** Owner only. Never changes our own prices; price "0" takes away what was saved. */
export const seenPricesApi = {
  get: () => api.get<SeenPrice[]>('/api/pricing/seen'),
  save: (prices: { vegetableId: number; price: string }[]) =>
    api.post<SeenPrice[]>('/api/pricing/seen', { prices }),
}

const seenKey = [...pricingKeys.all, 'seen'] as const

export function useSeenPrices() {
  return useQuery({ queryKey: seenKey, queryFn: seenPricesApi.get })
}

export function useSaveSeenPrices() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: seenPricesApi.save,
    // The suggestions follow these prices.
    onSuccess: () => void qc.invalidateQueries({ queryKey: pricingKeys.all }),
  })
}
