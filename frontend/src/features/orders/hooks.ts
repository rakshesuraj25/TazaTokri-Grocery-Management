import {
  keepPreviousData,
  queryOptions,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { catalogKeys } from '@/features/catalog/hooks'
import { inventoryKeys } from '@/features/inventory/hooks'
import { nextPageOf } from '@/lib/paging'
import { ordersApi } from './api'
import type {
  OrderResponse,
  OrderStatus,
  PackOrderRequest,
  PlaceOrderRequest,
  VerifyPaymentRequest,
} from './types'

export const ordersKeys = {
  all: ['orders'] as const,
  customerList: (page = 0) => [...ordersKeys.all, 'customer', page] as const,
  customerAll: (words = '') => [...ordersKeys.all, 'customer', 'all', words] as const,
  customerDetail: (id: number | string) =>
    [...ordersKeys.all, 'customer', 'detail', String(id)] as const,
  staffList: (date?: string, status?: OrderStatus) =>
    [...ordersKeys.all, 'staff', date ?? '', status ?? ''] as const,
  staffOpen: () => [...ordersKeys.all, 'staff', 'open'] as const,
  staffDetail: (id: number | string) => [...ordersKeys.all, 'staff', 'detail', String(id)] as const,
}

export const customerOrdersQuery = (page: number) =>
  queryOptions({
    queryKey: ordersKeys.customerList(page),
    queryFn: () => ordersApi.listCustomerOrders(page),
  })

export function useCustomerOrders(page = 0, enabled = true) {
  return useQuery({ ...customerOrdersQuery(page), enabled, refetchOnWindowFocus: false })
}

/**
 * The customer's whole order history, newest first, loaded in parts of 20 while scrolling. The server looks for
 * the words in all of it, not only in the parts that are here.
 */
export function useCustomerOrderHistory(words = '') {
  return useInfiniteQuery({
    queryKey: ordersKeys.customerAll(words),
    queryFn: ({ pageParam }) => ordersApi.listCustomerOrders(pageParam, words),
    initialPageParam: 0,
    getNextPageParam: nextPageOf(20),
    // While a new search is on its way the old list stays, so the page does not jump.
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
  })
}

/** The owner's limit on the first cash orders. When it cannot be read, the server still checks it. */
export function useCashLimit() {
  return useQuery({
    queryKey: ['customer', 'cash-limit'],
    queryFn: () => ordersApi.cashLimit(),
    staleTime: 0,
    retry: false,
  })
}

export function useCustomerOrder(id?: number | string, refetchInterval?: number | false) {
  return useQuery({
    queryKey: ordersKeys.customerDetail(id ?? ''),
    queryFn: () => ordersApi.getCustomerOrder(id!),
    enabled: id !== undefined && id !== '',
    refetchInterval,
    refetchOnWindowFocus: false,
  })
}

export function usePlaceOrder() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: PlaceOrderRequest) => ordersApi.placeCustomerOrder(body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ordersKeys.all })
      void qc.invalidateQueries({ queryKey: catalogKeys.all })
    },
  })
}

export function useCancelCustomerOrder() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, reason }: { id: number | string; reason?: string }) =>
      ordersApi.cancelCustomerOrder(id, reason),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ordersKeys.all })
      void qc.invalidateQueries({ queryKey: catalogKeys.all })
    },
  })
}

const deliveryCodeKey = (orderId: number | string) =>
  [...ordersKeys.customerDetail(orderId), 'delivery-code'] as const

/**
 * The server gives the same code until it runs out, so asking again is safe. Asking every minute brings the next code,
 * and tells when the rider has checked it or the shop has allowed the delivery without it.
 */
export function useDeliveryCode(orderId: number | string) {
  return useQuery({
    queryKey: deliveryCodeKey(orderId),
    queryFn: () => ordersApi.deliveryCode(orderId),
    staleTime: 0,
    gcTime: 0,
    refetchInterval: 60_000,
    refetchOnWindowFocus: 'always',
    retry: false,
  })
}

export function useNewDeliveryCode(orderId: number | string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => ordersApi.deliveryCode(orderId, true),
    onSuccess: (code) => qc.setQueryData(deliveryCodeKey(orderId), code),
  })
}

export function useStartOnlinePayment() {
  return useMutation({
    mutationFn: (orderId: number | string) => ordersApi.startOnlinePayment(orderId),
  })
}

export function useVerifyOnlinePayment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ orderId, body }: { orderId: number | string; body: VerifyPaymentRequest }) =>
      ordersApi.verifyOnlinePayment(orderId, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ordersKeys.all })
    },
  })
}

export function useFailOnlinePayment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      orderId,
      body,
    }: {
      orderId: number | string
      body: { razorpayOrderId: string; razorpayPaymentId?: string; reason?: string }
    }) => ordersApi.failOnlinePayment(orderId, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ordersKeys.all })
    },
  })
}

/** `open`: everything that still needs work, whatever its day. */
export function useStaffOrders(
  params: { date?: string; status?: OrderStatus; open?: boolean } = {},
) {
  return useQuery({
    queryKey: params.open
      ? ordersKeys.staffOpen()
      : ordersKeys.staffList(params.date, params.status),
    queryFn: () => ordersApi.listStaffOrders(params),
    refetchOnWindowFocus: false,
  })
}

export function useStaffOrder(id?: number | string) {
  return useQuery({
    queryKey: ordersKeys.staffDetail(id ?? ''),
    queryFn: () => ordersApi.getStaffOrder(id!),
    enabled: id !== undefined && id !== '',
    refetchOnWindowFocus: false,
  })
}

export function useConfirmOrder() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number | string) => ordersApi.confirmOrder(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ordersKeys.all })
    },
  })
}

export function usePackOrder() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id: number | string; body: PackOrderRequest }) =>
      ordersApi.packOrder(id, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ordersKeys.all })
      void qc.invalidateQueries({ queryKey: inventoryKeys.all })
      void qc.invalidateQueries({ queryKey: catalogKeys.all })
    },
  })
}

function useItemChange<T>(mutationFn: (input: T) => Promise<OrderResponse>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ordersKeys.all })
      void qc.invalidateQueries({ queryKey: inventoryKeys.all })
      void qc.invalidateQueries({ queryKey: catalogKeys.all })
    },
  })
}

export function useReplaceItem() {
  return useItemChange(ordersApi.replaceItem)
}

export function useUndoReplaceItem() {
  return useItemChange(ordersApi.undoReplaceItem)
}

export function useCancelStaffOrder() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, reason }: { id: number | string; reason: string }) =>
      ordersApi.cancelStaffOrder(id, reason),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ordersKeys.all })
      void qc.invalidateQueries({ queryKey: inventoryKeys.all })
      void qc.invalidateQueries({ queryKey: catalogKeys.all })
    },
  })
}
