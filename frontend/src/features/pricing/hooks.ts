import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { catalogKeys } from '@/features/catalog/hooks'
import { nextPageOf } from '@/lib/paging'
import { pricingApi } from './api'
import type { MarkdownPriceRequest, SetPriceRequest } from './types'

export const pricingKeys = {
  all: ['pricing'] as const,
  current: () => [...pricingKeys.all, 'current'] as const,
  history: (vegId: number | string) => [...pricingKeys.all, 'history', String(vegId)] as const,
  suggestion: (vegId: number | string) =>
    [...pricingKeys.all, 'suggestion', String(vegId)] as const,
}

export function useCurrentPrices() {
  return useQuery({
    queryKey: pricingKeys.current(),
    queryFn: () => pricingApi.listCurrentPrices(),
  })
}

/** The server sends 20 prices at a time, newest first. */
export function usePriceHistory(vegId?: number | string) {
  return useInfiniteQuery({
    queryKey: pricingKeys.history(vegId ?? ''),
    queryFn: ({ pageParam }) => pricingApi.listPriceHistory(vegId!, pageParam),
    initialPageParam: 0,
    getNextPageParam: nextPageOf(20),
    enabled: vegId !== undefined && vegId !== '',
  })
}

export function usePriceSuggestion(vegId?: number | string) {
  return useQuery({
    queryKey: pricingKeys.suggestion(vegId ?? ''),
    queryFn: () => pricingApi.getSuggestion(vegId!),
    enabled: vegId !== undefined && vegId !== '',
    retry: false,
  })
}

export function useSetPrice() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ vegId, body }: { vegId: number | string; body: SetPriceRequest }) =>
      pricingApi.setPrice(vegId, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: pricingKeys.all })
      void qc.invalidateQueries({ queryKey: catalogKeys.all })
    },
  })
}

export function useApplyPriceSuggestion() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (vegId: number | string) => pricingApi.applySuggestion(vegId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: pricingKeys.all })
      void qc.invalidateQueries({ queryKey: catalogKeys.all })
    },
  })
}

export function useApplyMarkdownPrice() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ vegId, body }: { vegId: number | string; body: MarkdownPriceRequest }) =>
      pricingApi.applyMarkdown(vegId, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: pricingKeys.all })
      void qc.invalidateQueries({ queryKey: catalogKeys.all })
    },
  })
}
