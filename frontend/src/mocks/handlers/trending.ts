/**
 * MSW handler for GET /api/public/vegetables/trending (Phase 5.5), used ONLY when VITE_USE_MOCKS=true or in
 * tests. Answers "nothing trending"; tests that need trends mock catalogApi.trending directly.
 */
import { http, HttpResponse } from 'msw'

const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8080'

export const trendingHandler = http.get(`${BASE_URL}/api/public/vegetables/trending`, () => HttpResponse.json([]))
