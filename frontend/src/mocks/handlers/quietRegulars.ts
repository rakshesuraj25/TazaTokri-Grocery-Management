/**
 * MSW handler for GET /api/owner/retention/quiet-regulars (Phase 5.4), used ONLY when VITE_USE_MOCKS=true or
 * in tests. Answers "nobody overdue"; tests that need rows mock retentionApi.getQuietRegulars directly.
 */
import { http, HttpResponse } from 'msw'

const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8080'

export const quietRegularsHandler = http.get(`${BASE_URL}/api/owner/retention/quiet-regulars`, () =>
  HttpResponse.json({ windowDays: 180, minOrderDays: 4, customers: [] }),
)
