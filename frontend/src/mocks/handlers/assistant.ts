/**
 * MSW handlers for the assistant (Phase 5.7–5.9), used ONLY when VITE_USE_MOCKS=true or in tests.
 * They answer "assistant switched off", so screens look as they do today; tests that need the assistant
 * mock assistantApi directly.
 */
import { http, HttpResponse } from 'msw'

const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8080'

export const assistantHandlers = [
  http.get(`${BASE_URL}/api/assistant/status`, () =>
    HttpResponse.json({ enabled: false, role: 'CUSTOMER', remainingToday: 0 }),
  ),
  http.get(`${BASE_URL}/api/assistant/product-health`, ({ request }) => {
    const url = new URL(request.url)
    return HttpResponse.json({
      month: url.searchParams.get('month'),
      lang: url.searchParams.get('lang') ?? 'en',
      body: null,
      createdAt: null,
      enabled: false,
    })
  }),
]
