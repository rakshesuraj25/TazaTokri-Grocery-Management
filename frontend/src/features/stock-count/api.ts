import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { catalogKeys } from '@/features/catalog/hooks'
import type { BaseUnit } from '@/features/catalog/types'
import { inventoryKeys } from '@/features/inventory/hooks'
import { api } from '@/lib/api'

export type CountStatus = 'MATCHED' | 'WAITING' | 'ACCEPTED' | 'REJECTED' | 'REPLACED'

interface Named {
  vegetableId: number
  nameEn: string
  nameMr?: string | null
  nameHi?: string | null
  unit: BaseUnit
}

export interface StockCount {
  id: number
  appQuantity: string | number
  countedQuantity: string | number
  /** Below zero: goods are missing. */
  difference: string | number
  status: CountStatus
  countedAt: string
}

export interface CountItem extends Named {
  reason: 'OFTEN_WRONG' | 'WASTED' | 'SELLS_A_LOT' | 'NOT_COUNTED'
  lastCountedOn: string | null
  count: StockCount | null
}

export interface WaitingCount extends Named {
  id: number
  appQuantity: string | number
  countedQuantity: string | number
  difference: string | number
  value: string | number | null
  countedAt: string
  countedBy: string | null
}

export const stockCountApi = {
  today: () => api.get<CountItem[]>('/api/staff/stock-count'),
  count: (body: { vegetableId: number; counted: string }) =>
    api.post<StockCount>('/api/staff/stock-count', body),
  waiting: () => api.get<WaitingCount[]>('/api/owner/stock-count/waiting'),
  decide: ({ id, accept }: { id: number; accept: boolean }) =>
    api.post<void>(`/api/owner/stock-count/${id}/${accept ? 'accept' : 'reject'}`),
}

const keys = {
  all: ['stock-count'] as const,
  today: ['stock-count', 'today'] as const,
  waiting: ['stock-count', 'waiting'] as const,
}

export function useCountList() {
  return useQuery({ queryKey: keys.today, queryFn: stockCountApi.today })
}

/** Owner only. */
export function useWaitingCounts(enabled: boolean) {
  return useQuery({ queryKey: keys.waiting, queryFn: stockCountApi.waiting, enabled })
}

export function useCountStock() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: stockCountApi.count,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: catalogKeys.all })
      void qc.invalidateQueries({ queryKey: keys.all })
      void qc.invalidateQueries({ queryKey: inventoryKeys.all })
    },
  })
}

export function useDecideCount() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: stockCountApi.decide,
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: catalogKeys.all })
      void qc.invalidateQueries({ queryKey: keys.all })
      void qc.invalidateQueries({ queryKey: inventoryKeys.all })
    },
  })
}
