import { useMutation, useQuery } from '@tanstack/react-query'
import { aiApi } from './api'

export const aiKeys = {
  all: ['ai'] as const,
  status: () => [...aiKeys.all, 'status'] as const,
}

export function useAiStatus(enabled = true) {
  return useQuery({
    queryKey: aiKeys.status(),
    queryFn: () => aiApi.getStatus(),
    enabled,
    staleTime: 60_000,
  })
}

/** Reads a bill from the cut-out photo when there is one, otherwise from the pasted lines. */
export function useExtractPurchaseInvoice() {
  return useMutation({
    mutationFn: (input: { photo?: Blob; rawText: string }) =>
      input.photo ? aiApi.readBillPhoto(input.photo) : aiApi.readBillText(input.rawText),
  })
}

export function useExtractQuickSaleList() {
  return useMutation({
    mutationFn: (rawText: string) => aiApi.extractQuickSaleList(rawText),
  })
}
