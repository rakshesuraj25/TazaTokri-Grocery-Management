import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { ordersKeys } from './hooks'

/** What waits for somebody in the shop right now. */
export interface WaitingWork {
  /** Today's orders to confirm or pack. */
  orders: number
  /** Packed orders that no rider has yet. */
  riders: number
  complaints: number
  /** Forgotten passwords. Only the owner can help, so 0 for staff. */
  help: number
}

/** The page where each kind of work is done. */
export const WAITING_AT: Record<keyof WaitingWork, string> = {
  orders: '/staff/orders',
  riders: '/staff/riders',
  complaints: '/staff/complaints',
  help: '/staff/customer-help',
}

export const waitingWorkKey = [...ordersKeys.all, 'waiting'] as const

/** Asked again every minute and after every change of an order. Empty until the server has answered. */
export function useWaitingWork(): { kind: keyof WaitingWork; to: string; count: number }[] {
  const { data } = useQuery({
    queryKey: waitingWorkKey,
    queryFn: () => api.get<WaitingWork>('/api/staff/waiting'),
    refetchInterval: 60_000,
    staleTime: 30_000,
    retry: false,
  })
  if (!data) return []
  return (Object.keys(WAITING_AT) as (keyof WaitingWork)[])
    .map((kind) => ({ kind, to: WAITING_AT[kind], count: data[kind] ?? 0 }))
    .filter(({ count }) => count > 0)
}
