import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'

/** The cheaper or the dearer days of one vegetable. `leftPerDay` is null when its buying cost is not known. */
export interface PriceEffectHalf {
  days: number
  price: string | number
  soldPerDay: string | number
  leftPerDay: string | number | null
}

export interface PriceEffectLine {
  vegetableId: number
  nameEn: string
  nameMr: string | null
  nameHi: string | null
  unit: string
  cheaper: PriceEffectHalf
  dearer: PriceEffectHalf
  better: 'CHEAPER' | 'DEARER' | 'NO_CLEAR_DIFFERENCE'
}

export interface PriceEffectReport {
  lookBackDays: number
  neededDaysEach: number
  openDays: number
  notEnough: number
  lines: PriceEffectLine[]
}

export const priceEffectApi = {
  get: () => api.get<PriceEffectReport>('/api/pricing/effect'),
}

export function usePriceEffect() {
  return useQuery({ queryKey: ['pricing', 'effect'], queryFn: () => priceEffectApi.get() })
}
