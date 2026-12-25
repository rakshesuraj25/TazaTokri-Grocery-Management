import type { OrderItemResponse, OrderResponse } from './types'

/** The item packed in place of this one, if there is one. */
export function replacementOf(order: OrderResponse, item: OrderItemResponse) {
  return order.items.find(
    (i) =>
      i.replacesVegetableId != null && String(i.replacesVegetableId) === String(item.vegetableId),
  )
}

/** After a replacement or its undo: keep what was already weighed, reset only what changed. */
export function weightsAfterChange(
  before: Record<string, string>,
  order: OrderResponse,
  missingId: number | string,
): Record<string, string> {
  const next = startWeights(order)
  for (const key of Object.keys(next)) {
    if (key !== String(missingId) && key in before) next[key] = before[key]
  }
  return next
}

/** What the packing screen starts with: an item that was replaced is not packed. */
export function startWeights(order: OrderResponse): Record<string, string> {
  return Object.fromEntries(
    order.items.map((i) => [
      String(i.vegetableId),
      replacementOf(order, i) ? '0' : String(i.actualQuantity ?? i.quantity),
    ]),
  )
}
