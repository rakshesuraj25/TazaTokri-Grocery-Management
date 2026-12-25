import { api } from '@/lib/api'
import type { AiStatusResponse, PurchaseInvoiceDraftDto, QuickSaleDraftDto } from './types'

export const aiApi = {
  getStatus: () => api.get<AiStatusResponse>('/api/ai/status'),

  /** The only call that sends a picture to Google, and only the part the person left inside the box. */
  readBillPhoto: (photo: Blob) => {
    const form = new FormData()
    form.append('photo', photo, 'bill.jpg')
    return api.post<PurchaseInvoiceDraftDto>('/api/ai/bill-photo/read', form)
  },

  billPhotoChecked: (readId: number, score: { lines: number; right: number }) =>
    api.post<void>(`/api/ai/bill-photo/${readId}/checked`, score),

  readBillText: (rawText: string) =>
    api.post<PurchaseInvoiceDraftDto>('/api/ai/purchase-invoice/extract-text', { rawText }),

  extractQuickSaleList: (rawText: string) =>
    api.post<QuickSaleDraftDto>('/api/ai/quick-sale/extract-text', { rawText }),
}
