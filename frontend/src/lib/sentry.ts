import { api, toApiError } from './api'

/**
 * Tells our own server when the app crashes. The server removes personal data and passes it on to
 * Sentry (only when SENTRY_DSN is set there), so the browser never talks to Sentry itself.
 */

export interface FrontendCapturedError {
  message: string
  category: string
  environment: string
  timestamp: string
}

const SECRET_REGEX =
  /(Bearer\s+[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+)|((?:password|token|otp|secret|signature)\s*[=:]\s*[^\s,&"']+)/gi

const recentFrontendErrors: FrontendCapturedError[] = []

export function scrubSensitiveFrontendText(text: string): string {
  if (!text) return ''
  return text.replace(SECRET_REGEX, '[REDACTED]').replace(/\b\d{6}\b/g, '[REDACTED_CODE]')
}

export function captureFrontendError(
  error: unknown,
  category = 'UNHANDLED_FRONTEND_ERROR',
): FrontendCapturedError {
  const rawMessage =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : 'Unknown frontend error'
  const scrubbed = scrubSensitiveFrontendText(rawMessage)
  const environment = import.meta.env.MODE || 'development'

  const entry: FrontendCapturedError = {
    message: scrubbed,
    category,
    environment,
    timestamp: new Date().toISOString(),
  }

  if (recentFrontendErrors.length >= 30) {
    recentFrontendErrors.shift()
  }
  recentFrontendErrors.push(entry)
  if (import.meta.env.PROD) sendToServer(entry, error)
  return entry
}

/** Things browsers and lost connections cause, which we cannot fix. */
const NOT_OUR_FAULT = /ResizeObserver loop|^Script error|network error|failed to fetch|load failed/i
const MAX_PER_VISIT = 5
const sent = new Set<string>()

function sendToServer(entry: FrontendCapturedError, error: unknown): void {
  // A refused request (status > 0) already reached the server and was shown to the person.
  if (toApiError(error).status >= 0 || NOT_OUR_FAULT.test(entry.message)) return
  if (sent.has(entry.message) || sent.size >= MAX_PER_VISIT) return
  sent.add(entry.message)
  const stack = error instanceof Error ? (error.stack ?? '') : ''
  void api
    .post(
      '/api/client-errors',
      {
        category: entry.category,
        message: entry.message.slice(0, 500) || 'Unknown error',
        page: window.location.pathname.slice(0, 200),
        stack: scrubSensitiveFrontendText(stack).slice(0, 3000),
      },
      { public: true },
    )
    .catch(() => undefined)
}

export function getRecentFrontendErrors(): FrontendCapturedError[] {
  return [...recentFrontendErrors]
}

export function initFrontendMonitoring(): void {
  if (typeof window === 'undefined') return
  window.addEventListener('error', (event) => {
    captureFrontendError(event.error ?? event.message, 'WINDOW_ERROR')
  })
  window.addEventListener('unhandledrejection', (event) => {
    captureFrontendError(event.reason, 'UNHANDLED_PROMISE_REJECTION')
  })
}
