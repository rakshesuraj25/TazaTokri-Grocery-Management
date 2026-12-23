/**
 * MSW handler for GET /api/public/vegetables/together (Phase 5.3), used ONLY when VITE_USE_MOCKS=true or in
 * tests. Answers "no suggestions" so screens that show the basket stay quiet; tests that need suggestions
 * mock catalogApi.boughtTogether directly.
 */
import { http, HttpResponse } from 'msw'

const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8080'

export const boughtTogetherHandler = http.get(`${BASE_URL}/api/public/vegetables/together`, () =>
  HttpResponse.json([]),
)
