import type { OrderResponse, OrderStatus } from './types'

/** The steps of an order that goes well, in their order. */
export const HAPPY_STEPS: OrderStatus[] = [
  'PLACED',
  'CONFIRMED',
  'PACKED',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
]

type WithStatus = Pick<OrderResponse, 'status'>

/** Ordered and neither delivered nor cancelled yet. */
export const isRunning = (order: WithStatus | undefined) =>
  order !== undefined && order.status !== 'DELIVERED' && order.status !== 'CANCELLED'

/** 1 for "placed" to 5 for "delivered"; 0 before it is paid. */
export const stepOf = (order: WithStatus) => HAPPY_STEPS.indexOf(order.status) + 1
