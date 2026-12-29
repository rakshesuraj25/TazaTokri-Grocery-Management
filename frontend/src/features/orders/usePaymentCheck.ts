import { useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ordersApi } from './api'
import { ordersKeys } from './hooks'
import type { OrderResponse } from './types'

const ASK_EVERY_MS = 10_000

/**
 * While an order waits for its online payment, asks our server to look at Razorpay itself.
 * On a phone the payment app opens on top and the "paid" answer to this page can get lost.
 * Also asks at once when the customer comes back to the page.
 */
export function usePaymentCheck(order: OrderResponse | undefined) {
  const qc = useQueryClient()
  const { data, refetch } = useQuery({
    queryKey: ['payment-check', String(order?.id ?? '')],
    queryFn: () => ordersApi.checkOnlinePayment(order!.id),
    enabled: order?.status === 'PENDING_PAYMENT',
    refetchInterval: ASK_EVERY_MS,
    refetchOnWindowFocus: 'always',
    staleTime: 0,
    retry: false,
  })
  const isSettled = data !== undefined && data.status !== 'PENDING_PAYMENT'

  useEffect(() => {
    if (isSettled) void qc.invalidateQueries({ queryKey: ordersKeys.all })
  }, [isSettled, qc])

  /** Asks now. True when the order no longer waits for its payment. */
  return async () => {
    const { data: answer } = await refetch()
    return answer !== undefined && answer.status !== 'PENDING_PAYMENT'
  }
}
