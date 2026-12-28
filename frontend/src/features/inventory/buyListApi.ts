import { keepPreviousData, useQuery } from '@tanstack/react-query'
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
  /** Expected sales for all days covered, after weekday and festival. */
  expectedDemand?: string | number | null
  /** True when a festival changed the amount. */
  festival?: boolean
}

export interface FestivalNote {
  key: string
  name: { en: string; mr: string; hi: string }
  from: string
  to: string
  inList: boolean
  learnedItems: number
  items: { vegetableId: number; nameEn: string; nameMr: string | null; nameHi: string | null }[]
}

/** Whether the weekday pattern is used, and how far off both ways were on the last 4 weeks (percent). */
export interface WeekdayCheck {
  ready: boolean
  openDays: number
  neededDays: number
  inUse: boolean
  averageMiss: number | null
  weekdayMiss: number | null
}

export const FESTIVAL_EXTRAS = [0, 25, 50, 100] as const
export type FestivalExtra = (typeof FESTIVAL_EXTRAS)[number]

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
  forecast?: WeekdayCheck | null
  festivals?: FestivalNote[]
  festivalDatesUntil?: string | null
}

/** What the buy list hands to the New Purchase form through router state. */
export interface PurchasePrefill {
  supplierId: number | null
  transportCost?: string
  items: { vegetableId: number; quantity: string; ratePerUnit: string }[]
}

export const buyListApi = {
  get: (coverDays: CoverDays, festivalExtra: FestivalExtra = 0) =>
    api.get<BuyList>(
      `/api/inventory/buy-list?coverDays=${coverDays}&festivalExtra=${festivalExtra}`,
    ),
}

export function useBuyList(coverDays: CoverDays, festivalExtra: FestivalExtra = 0) {
  return useQuery({
    queryKey: ['inventory', 'buy-list', coverDays, festivalExtra],
    queryFn: () => buyListApi.get(coverDays, festivalExtra),
    // The list stays on screen while another choice is being worked out.
    placeholderData: keepPreviousData,
  })
}
