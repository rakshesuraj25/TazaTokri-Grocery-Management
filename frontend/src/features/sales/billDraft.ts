import { useAuthStore } from '@/features/auth/store'
import type { BillLine } from './components/QuickSaleBill'
import type { SalePaymentMethod } from './types'

const STORAGE_KEY = 'tazatokri-bill-draft'
/** Older than one working day: forget it, so yesterday's bill never appears at the counter. */
const MAX_AGE_MS = 12 * 60 * 60 * 1000

export interface BillDraft {
  lines: BillLine[]
  paymentMethod: SalePaymentMethod
  /** Kept with the bill: if the sale was saved but the reply was lost, a retry cannot bill twice. */
  clientRef: string
}

interface StoredDraft extends BillDraft {
  userId: number
  savedAt: number
}

/** Who the bill belongs to. Another user on the same device must not see it. */
export function currentBillOwner(): number | null {
  return useAuthStore.getState().user?.userId ?? null
}

/**
 * The unfinished bill of this browser tab. sessionStorage survives a refresh and an expired login,
 * but two tabs never share a bill: with one clientRef the server would treat the second as a repeat.
 */
export function loadBillDraft(userId: number | null): BillDraft | null {
  if (userId === null) return null
  try {
    const stored = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null') as StoredDraft | null
    if (!stored || stored.userId !== userId || !stored.clientRef) return null
    if (!(Date.now() - stored.savedAt < MAX_AGE_MS)) return null
    if (!Array.isArray(stored.lines) || !stored.lines.every((l) => l?.item?.id && l.quantity)) {
      return null
    }
    return {
      lines: stored.lines,
      paymentMethod: stored.paymentMethod === 'UPI' ? 'UPI' : 'CASH',
      clientRef: stored.clientRef,
    }
  } catch {
    return null
  }
}

export function saveBillDraft(userId: number | null, draft: BillDraft): void {
  if (userId === null) return
  try {
    if (draft.lines.length === 0) {
      sessionStorage.removeItem(STORAGE_KEY)
      return
    }
    const stored: StoredDraft = { ...draft, userId, savedAt: Date.now() }
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(stored))
  } catch {
    // Storage full or blocked: selling must continue, only the safety copy is lost
  }
}
