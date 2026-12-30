/**
 * MSW handler for GET /api/public/vegetables/trending (Phase 5.5), used ONLY when VITE_USE_MOCKS=true or in
 * tests. Answers "nothing trending"; tests that need trends mock catalogApi.trending directly.
 */
import { http, HttpResponse } from 'msw'

const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8080'

/** No dish has an own photo of the shop. */
export const dishPhotosHandler = http.get(`${BASE_URL}/api/public/dish-photos`, () => HttpResponse.json({}))

export const trendingHandler = http.get(`${BASE_URL}/api/public/vegetables/trending`, () => HttpResponse.json([]))
