import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { customerHelpApi } from './api'

const keys = {
  requests: ['customer-help', 'password-requests'] as const,
  mine: ['customer-help', 'my-phone'] as const,
}

/** Owner only. */
export function usePasswordRequests(enabled: boolean) {
  return useQuery({
    queryKey: keys.requests,
    queryFn: customerHelpApi.passwordRequests,
    enabled,
    refetchInterval: 60_000,
  })
}

export function useMakePasswordCode() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: customerHelpApi.makeCode,
    onSettled: () => qc.invalidateQueries({ queryKey: keys.requests }),
  })
}

export function useRefusePasswordRequest() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: customerHelpApi.refuse,
    onSettled: () => qc.invalidateQueries({ queryKey: keys.requests }),
  })
}

export function useConfirmPhone() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: customerHelpApi.confirmPhone,
    // Order cards show whether the number is checked.
    onSuccess: () => qc.invalidateQueries({ queryKey: ['orders'] }),
  })
}

export function useMyPhoneCheck() {
  return useQuery({ queryKey: keys.mine, queryFn: customerHelpApi.myPhoneCheck })
}
