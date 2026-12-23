import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { mandiApi } from './api'

export const mandiKeys = {
  all: ['mandi'] as const,
  compare: (date: string | null, market: string | null) => [...mandiKeys.all, 'compare', date, market] as const,
}

export function useMandiComparison(date: string | null, market: string | null) {
  return useQuery({
    queryKey: mandiKeys.compare(date, market),
    queryFn: () => mandiApi.compare(date, market),
    retry: false,
  })
}

export function useImportMandiPrices() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (csv: string) => mandiApi.importCsv(csv),
    onSuccess: () => void qc.invalidateQueries({ queryKey: mandiKeys.all }),
  })
}
