import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { BaseUnit } from '@/features/catalog/types'
import { catalogKeys } from '@/features/catalog/hooks'
import { api } from '@/lib/api'
import { pricingKeys } from './hooks'

export type PriceReason =
  | 'BELOW_COST'
  | 'NO_PRICE'
  | 'BELOW_CITY'
  | 'MARKET_UP'
  | 'MARKET_DOWN'
  | 'SLOW'
  | 'SELLING_FAST'
  | 'ABOVE_USUAL'
  | 'STEADY'

export interface DailyPriceSettings {
  city: string
  marginPercent: string | number
  extraPerKg: string | number
}

interface Named {
  vegetableId: number
  nameEn: string
  nameMr: string | null
  nameHi: string | null
  unit: BaseUnit
}

export interface DailyPriceLine extends Named {
  /** What the cost comes from: our own purchase, the chosen city, all markets, or nothing but a seen price. */
  basis: 'PURCHASE' | 'CITY' | 'ALL_MARKETS' | 'SEEN'
  cost: string | number | null
  cityPerKg: string | number | null
  allMarketsPerKg: string | number | null
  marketDate: string | null
  currentPrice: string | number | null
  suggested: string | number
  changePercent: number | null
  bigChange: boolean
  reason: PriceReason
  /** Everything that is true about this price today; `reason` is the most important one. */
  facts?: PriceReason[]
  stock?: string | number | null
  soldWeek?: string | number | null
  byAi: boolean
  /** The wastage in this price, and what the shop really wasted (null: too few purchases to know). */
  wastagePercent?: string | number | null
  realWastagePercent?: string | number | null
  /** What customers pay in the city; an estimate unless there is a day on which it was seen. */
  citySells?: string | number | null
  citySeenOn?: string | null
}

export interface DailyPrices {
  date: string
  settings: DailyPriceSettings
  cities: string[]
  marketDate: string | null
  marketOld: boolean
  canFetch: boolean
  aiOn: boolean
  aiAt: string | null
  lines: DailyPriceLine[]
  noCost: Named[]
}

export interface PriceToApply {
  vegetableId: number
  price: string
  /** Somebody chose this price: it is not the suggested one. */
  byHand?: boolean
}

/** Owner only. Only `apply` changes prices. */
export const dailyPricesApi = {
  get: () => api.get<DailyPrices>('/api/pricing/daily'),
  saveSettings: (body: DailyPriceSettings) =>
    api.put<DailyPrices>('/api/pricing/daily/settings', body),
  fetchMarket: () => api.post<DailyPrices>('/api/pricing/daily/market'),
  askAi: () => api.post<DailyPrices>('/api/pricing/daily/ai'),
  apply: (prices: PriceToApply[]) =>
    api.post<{ count: number }>('/api/pricing/daily/apply', { prices }),
}

const dailyKey = [...pricingKeys.all, 'daily'] as const

export function useDailyPrices() {
  return useQuery({ queryKey: dailyKey, queryFn: dailyPricesApi.get, retry: false })
}

/** Saving the settings, getting market prices and asking the AI all answer with the new list. */
export function useDailyPricesAction<T = void>(action: (value: T) => Promise<DailyPrices>) {
  const qc = useQueryClient()
  return useMutation({ mutationFn: action, onSuccess: (data) => qc.setQueryData(dailyKey, data) })
}

export function useApplyDailyPrices() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: dailyPricesApi.apply,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: pricingKeys.all })
      void qc.invalidateQueries({ queryKey: catalogKeys.all })
    },
  })
}
