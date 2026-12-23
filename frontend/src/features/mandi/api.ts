import { api } from '@/lib/api'
import type { MandiComparison, MandiImportResult } from './types'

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
