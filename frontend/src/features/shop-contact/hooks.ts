import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { shopContactApi } from './api'

const KEY = ['public', 'shop-contact'] as const

export function useShopContact() {
  return useQuery({ queryKey: KEY, queryFn: shopContactApi.get, staleTime: 5 * 60_000 })
}

export function useSaveShopContact() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: shopContactApi.save,
    onSuccess: (saved) => qc.setQueryData(KEY, saved),
  })
}

/** The number customers can message, if the owner has filled one in. */
export function useShopWhatsApp(): string | null {
  const { data } = useShopContact()
  return data?.whatsapp || data?.phone || null
}
