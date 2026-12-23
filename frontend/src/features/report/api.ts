import { api } from '@/lib/api'
import type {
  BoughtTogetherResponse,
  BusinessIntelligenceReportResponse,
  DailyReportResponse,
  DaySummaryResponse,
  MissedSalesResponse,
  OperationalHealthResponse,
  WastageReportResponse,
} from './types'

export const reportApi = {
  /** OWNER only */
  getDailyReport: (date?: string) => {
    const qs = date ? `?date=${encodeURIComponent(date)}` : ''
    return api.get<DailyReportResponse>(`/api/reports/daily${qs}`)
  },

  /** OWNER and STAFF — Daily & weekly wastage report with actual purchase landed cost */
  getWastageReport: (date?: string) => {
    const qs = date ? `?date=${encodeURIComponent(date)}` : ''
    return api.get<WastageReportResponse>(`/api/reports/wastage${qs}`)
  },

  /** OWNER and STAFF — Inventory valuation, stock movement, sales performance, profitability & freshness batches */
  getBusinessIntelligence: (from?: string, to?: string) => {
    const params = new URLSearchParams()
    if (from) params.set('from', from)
    if (to) params.set('to', to)
    const qs = params.toString() ? `?${params.toString()}` : ''
    return api.get<BusinessIntelligenceReportResponse>(`/api/reports/intelligence${qs}`)
  },

  /** OWNER only — today's summary and warnings as numbers (Phase 4.3) */
  getDaySummary: () => api.get<DaySummaryResponse>('/api/reports/day-summary'),

  /** OWNER only. `month` looks like 2026-12. */
  getMissedSales: (month: string) =>
    api.get<MissedSalesResponse>(`/api/reports/missed-sales?month=${encodeURIComponent(month)}`),

  /** OWNER only — pairs often bought together (Phase 5.3) */
  getBoughtTogether: () => api.get<BoughtTogetherResponse>('/api/reports/bought-together'),

  /** OWNER and STAFF — Operational health, database connectivity, backup status & provider flags */
  getOperationalHealth: () => api.get<OperationalHealthResponse>('/api/ops/health'),
}
