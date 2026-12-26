import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { waitingWorkKey } from '@/features/orders/waitingWork'
import { complaintsApi, type ComplaintStatus } from './api'

export const complaintKeys = {
  all: ['complaints'] as const,
  mine: (orderId: number | string) => [...complaintKeys.all, 'mine', String(orderId)] as const,
  list: (status?: ComplaintStatus) => [...complaintKeys.all, 'list', status ?? 'ALL'] as const,
}

export function useMyComplaint(orderId: number | string, enabled: boolean) {
  return useQuery({
    queryKey: complaintKeys.mine(orderId),
    queryFn: async () => (await complaintsApi.mine(orderId)) ?? null,
    enabled,
  })
}

export function useSubmitComplaint(orderId: number | string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { vegetableIds: (number | string)[]; description: string; photo: File }) =>
      complaintsApi.submit(orderId, v.vegetableIds, v.description, v.photo),
    onSuccess: () => void qc.invalidateQueries({ queryKey: complaintKeys.mine(orderId) }),
  })
}

export function useComplaints(status?: ComplaintStatus) {
  return useQuery({ queryKey: complaintKeys.list(status), queryFn: () => complaintsApi.list(status) })
}

export function useResolveComplaint() {
  const qc = useQueryClient()
  const done = () => {
    void qc.invalidateQueries({ queryKey: complaintKeys.all })
    void qc.invalidateQueries({ queryKey: ['payments'] })
    void qc.invalidateQueries({ queryKey: waitingWorkKey })
  }
  return {
    approve: useMutation({
      mutationFn: (v: { id: number; amount: string; upiReference?: string; note?: string }) =>
        complaintsApi.approve(v.id, { amount: v.amount, upiReference: v.upiReference, note: v.note }),
      onSuccess: done,
    }),
    reject: useMutation({
      mutationFn: (v: { id: number; note: string }) => complaintsApi.reject(v.id, v.note),
      onSuccess: done,
    }),
  }
}
