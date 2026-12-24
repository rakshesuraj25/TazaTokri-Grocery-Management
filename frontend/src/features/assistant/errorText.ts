import type { TFunction } from 'i18next'
import { toApiError } from '@/lib/api'

const KEYS: Record<string, string> = {
  ASSISTANT_BUSY: 'assistant.error.busy',
  ASSISTANT_DAILY_LIMIT: 'assistant.error.dailyLimit',
  ASSISTANT_TOO_SLOW: 'assistant.error.tooSlow',
  ASSISTANT_FAILED: 'assistant.error.failed',
}

/** Why the AI could not answer, in the user's language; other errors keep the server's message. */
export function assistantErrorText(t: TFunction, err: unknown): string {
  const { code, message } = toApiError(err)
  const key = code ? KEYS[code] : undefined
  return key ? t(key) : message
}
