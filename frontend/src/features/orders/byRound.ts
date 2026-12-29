interface Promised {
  deliveryDate?: string
  deliveryFrom?: string | null
}

/** Orders by the round they were promised for: the earliest first, those without hours at the end of their day. */
export function byRound(a: Promised, b: Promised): number {
  const when = (order: Promised) => `${order.deliveryDate ?? ''} ${order.deliveryFrom || '99:99'}`
  return when(a).localeCompare(when(b))
}
