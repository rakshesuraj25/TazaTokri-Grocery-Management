import { api } from '@/lib/api'
import type { OfflineBill } from './offlineBills'
import type { CreateSaleRequest, SaleResponse } from './types'

/** A customer is waiting at the counter: after this time the bill is kept on the phone instead. */
const COUNTER_WAIT_MS = 15_000

export const salesApi = {
  createSale: (body: CreateSaleRequest) =>
    api.post<SaleResponse>(
      '/api/sales',
      {
        ...body,
        items: body.items.map((item) => ({
          vegetableId: Number(item.vegetableId),
          quantity: item.quantity,
        })),
      },
      { timeoutMs: COUNTER_WAIT_MS },
    ),

  /** `today` is the owner's choice when the cash of that day is already closed. */
  saveOffline: (bill: OfflineBill, today: boolean) =>
    api.post<SaleResponse>('/api/sales/offline', {
      clientRef: bill.clientRef,
      paymentMethod: bill.paymentMethod,
      soldAt: bill.soldAt,
      today,
      items: bill.items.map(({ vegetableId, quantity, unitPrice }) => ({
        vegetableId,
        quantity,
        unitPrice,
      })),
    }),

  listSalesByDate: (date: string) =>
    api.get<SaleResponse[]>(`/api/sales?date=${encodeURIComponent(date)}`),

  getSale: (id: number | string) => api.get<SaleResponse>(`/api/sales/${id}`),

  cancelSale: (id: number | string, reason: string) =>
    api.post<SaleResponse>(`/api/sales/${id}/cancel`, { reason }),
}
