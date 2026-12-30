import { byRound } from './byRound'
import type { OrderResponse } from './types'

/** In which order staff see the orders. */
export type OrderSort = 'DELIVERY' | 'OLDEST' | 'NEWEST'

export const ORDER_SORTS: readonly OrderSort[] = ['DELIVERY', 'OLDEST', 'NEWEST']

const KEY = 'tazatokri-orders-sort'

/** The order chosen last on this device, so nobody has to choose it again every morning. */
export function savedSort(): OrderSort {
  try {
    const saved = localStorage.getItem(KEY) as OrderSort | null
    return saved && ORDER_SORTS.includes(saved) ? saved : 'DELIVERY'
  } catch {
    return 'DELIVERY'
  }
}

export function saveSort(sort: OrderSort) {
  try {
    localStorage.setItem(KEY, sort)
  } catch {
    // Without storage the choice lasts until the page is closed.
  }
}

export const isOpenOrder = (order: OrderResponse) =>
  !['DELIVERED', 'CANCELLED'].includes(order.status)

/**
 * Orders in one fixed order: what still needs work first, then as chosen, and first come, first served where two are
 * equal. Confirming or packing an order never moves it, so it stays under the finger.
 */
export function sortOrders(orders: readonly OrderResponse[], sort: OrderSort): OrderResponse[] {
  const cameFirst = (a: OrderResponse, b: OrderResponse) =>
    Date.parse(a.createdAt) - Date.parse(b.createdAt) || Number(a.id) - Number(b.id)
  return [...orders].sort(
    (a, b) =>
      Number(isOpenOrder(b)) - Number(isOpenOrder(a)) ||
      (sort === 'NEWEST'
        ? cameFirst(b, a)
        : (sort === 'DELIVERY' ? byRound(a, b) : 0) || cameFirst(a, b)),
  )
}

/** The same orders in parts, one for every day of delivery. */
export function byDay(orders: readonly OrderResponse[]) {
  const days = new Map<string, OrderResponse[]>()
  for (const order of orders) {
    const day = order.deliveryDate ?? ''
    days.set(day, [...(days.get(day) ?? []), order])
  }
  return [...days].map(([day, list]) => ({ day, orders: list }))
}
