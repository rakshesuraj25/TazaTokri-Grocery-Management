import { useQuery } from '@tanstack/react-query'
import { reportApi } from './api'

export const reportKeys = {
  all: ['report'] as const,
  daily: (date?: string) => [...reportKeys.all, 'daily', date ?? 'today'] as const,
  wastage: (date?: string) => [...reportKeys.all, 'wastage', date ?? 'today'] as const,
  intelligence: (from?: string, to?: string) =>
    [...reportKeys.all, 'intelligence', from ?? 'default', to ?? 'today'] as const,
  opsHealth: () => [...reportKeys.all, 'ops-health'] as const,
  daySummary: () => [...reportKeys.all, 'day-summary'] as const,
  missedSales: (month: string) => [...reportKeys.all, 'missed-sales', month] as const,
  boughtTogether: () => [...reportKeys.all, 'bought-together'] as const,
}

/** Today's summary for the owner dashboard. No retries: the card simply hides if it fails. */
export function useDaySummary() {
  return useQuery({
    queryKey: reportKeys.daySummary(),
    queryFn: () => reportApi.getDaySummary(),
    retry: false,
  })
}

/** Phase 5.1: sales missed in one month, per vegetable (owner only). */
export function useMissedSales(month: string) {
  return useQuery({
    queryKey: reportKeys.missedSales(month),
    queryFn: () => reportApi.getMissedSales(month),
    retry: false,
  })
}

export function useDailyReport(date?: string) {
  return useQuery({
    queryKey: reportKeys.daily(date),
    queryFn: () => reportApi.getDailyReport(date),
  })
}

export function useWastageReport(date?: string, enabled = true) {
  return useQuery({
    queryKey: reportKeys.wastage(date),
    queryFn: () => reportApi.getWastageReport(date),
    enabled,
  })
}

export function useBusinessIntelligenceReport(from?: string, to?: string, enabled = true) {
  return useQuery({
    queryKey: reportKeys.intelligence(from, to),
    queryFn: () => reportApi.getBusinessIntelligence(from, to),
    enabled,
  })
}

export function useOperationalHealth(enabled = true) {
  return useQuery({
    queryKey: reportKeys.opsHealth(),
    queryFn: () => reportApi.getOperationalHealth(),
    enabled,
    staleTime: 30_000,
  })
}

/** Phase 5.3: pairs often bought together, as combo ideas (owner only). */
export function useBoughtTogetherPairs() {
  return useQuery({
    queryKey: reportKeys.boughtTogether(),
    queryFn: () => reportApi.getBoughtTogether(),
    retry: false,
  })
}
