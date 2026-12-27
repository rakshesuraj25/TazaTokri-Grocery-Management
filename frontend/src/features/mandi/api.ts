import { api } from '@/lib/api'
import type { MandiComparison, MandiImportResult } from './types'

/** Asks for the average of all markets. Sending no market means "not chosen": the shop's nearest mandi. */
export const ALL_MARKETS = 'ALL'

/** Phase 5.6, owner only. */
export const mandiApi = {
  importCsv: (csv: string) => api.post<MandiImportResult>('/api/mandi/prices/import', { csv }),
  compare: (date: string | null, market: string | null) => {
    const qs = new URLSearchParams()
    if (date) qs.set('date', date)
    if (market) qs.set('market', market)
    const q = qs.toString()
    return api.get<MandiComparison>(`/api/mandi/prices/compare${q ? `?${q}` : ''}`)
  },
}
