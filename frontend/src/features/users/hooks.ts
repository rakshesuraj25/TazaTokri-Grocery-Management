import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { deliveryKeys } from '@/features/delivery/hooks'
import type { RegisterRequest } from '@/features/auth/types'
import { usersApi } from './api'
import type { CreateAddressRequest, TeamMember } from './types'

export const usersKeys = {
  all: ['users'] as const,
  addresses: () => [...usersKeys.all, 'addresses'] as const,
  team: () => [...usersKeys.all, 'team'] as const,
}

export function useCustomerAddresses(enabled = true) {
  return useQuery({
    queryKey: usersKeys.addresses(),
    queryFn: () => usersApi.listAddresses(),
    enabled,
  })
}

function useAddressChange<T, R>(change: (input: T) => Promise<R>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: change,
    onSuccess: () => qc.invalidateQueries({ queryKey: usersKeys.addresses() }),
  })
}

/** Saves a new address, or changes the one with this id. */
export const useSaveAddress = (id?: number | string) =>
  useAddressChange((body: CreateAddressRequest) =>
    id === undefined ? usersApi.createAddress(body) : usersApi.updateAddress(id, body),
  )

export const useMakeDefaultAddress = () => useAddressChange(usersApi.makeDefaultAddress)

export const useRemoveAddress = () => useAddressChange(usersApi.removeAddress)

/** Owner only. */
export function useTeam() {
  return useQuery({ queryKey: usersKeys.team(), queryFn: usersApi.team })
}

function useTeamChange<T, R>(change: (input: T) => Promise<R>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: change,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: deliveryKeys.people() })
      return qc.invalidateQueries({ queryKey: usersKeys.team() })
    },
  })
}

export const useRegisterUser = () =>
  useTeamChange((body: RegisterRequest) => usersApi.registerUser(body))

export const useChangeWorker = (id: number) =>
  useTeamChange((body: Pick<TeamMember, 'fullName' | 'roles'>) => usersApi.changeWorker(id, body))

export const useSwitchLogin = (id: number) =>
  useTeamChange((on: boolean) => usersApi.switchLogin(id, on))
