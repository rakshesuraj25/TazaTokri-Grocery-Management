import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'

export type CoverDays = 1 | 2 | 3

export interface BuyListLine {
  vegetableId: number
  nameEn: string
  nameMr: string | null
  nameHi: string | null
  unit: string
  currentStock: string | number
  avgDailyDemand: string | number
  suggestedQty: string | number
  rate: string | number | null
  rateDate: string | null
  estimatedCost: string | number | null
  urgent: boolean
}

export interface BuyListSupplierGroup {
  /** null = no supplier sold this item in the last 90 days */
  supplierId: number | null
  supplierName: string | null
  lines: BuyListLine[]
  estimatedTotal: string | number
}

export interface BuyList {
  forDate: string
  coverDays: number
  itemCount: number
  estimatedTotal: string | number
  noHistoryCount: number
  groups: BuyListSupplierGroup[]
}

/** What the buy list hands to the New Purchase form through router state. */
export interface PurchasePrefill {
  supplierId: number | null
  items: { vegetableId: number; quantity: string; ratePerUnit: string }[]
}

export const buyListApi = {
  get: (coverDays: CoverDays) => api.get<BuyList>(`/api/inventory/buy-list?coverDays=${coverDays}`),
}

export function useBuyList(coverDays: CoverDays) {
  return useQuery({
    queryKey: ['inventory', 'buy-list', coverDays],
    queryFn: () => buyListApi.get(coverDays),
  })
}
