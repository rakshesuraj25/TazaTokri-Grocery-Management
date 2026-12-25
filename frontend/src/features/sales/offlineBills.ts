import { useSyncExternalStore } from 'react'
import type { BaseUnit, StaffCatalogItem } from '@/features/catalog/types'
import { toApiError } from '@/lib/api'
import { dec, mulMoney, subMoney, sumMoney, toApiMoney, toApiQty } from '@/lib/money'
import { salesApi } from './api'
import type { BillLine } from './components/QuickSaleBill'
import type { SalePaymentMethod, SaleResponse } from './types'

/**
 * Counter bills made without internet. They wait in this browser until the server has them; the
 * bill's own `clientRef` makes sure that the server saves each one only once.
 */
export interface OfflineBill {
  clientRef: string
  paymentMethod: SalePaymentMethod
  soldAt: string
  userId: number | null
  soldBy: string
  items: OfflineBillItem[]
  total: string
  /** Why the server refused it. Such a bill waits for a person. */
  problem?: { code?: string; message: string }
}

export interface OfflineBillItem {
  vegetableId: number
  nameEn: string
  nameMr?: string | null
  nameHi?: string | null
  baseUnit: BaseUnit
  quantity: string
  unitPrice: string
  lineTotal: string
}

const BILLS_KEY = 'tazatokri-offline-bills'
const LIST_KEY = 'tazatokri-counter-list'
/** An older price list is not good enough to sell from. */
const LIST_MAX_AGE_MS = 24 * 60 * 60 * 1000

const NONE: OfflineBill[] = []
const listeners = new Set<() => void>()
let lastText: string | null = null
let lastBills: OfflineBill[] = NONE

/** Always read from storage, so that two open tabs never overwrite each other's bills. */
export function getOfflineBills(): OfflineBill[] {
  const text = localStorage.getItem(BILLS_KEY)
  if (text === lastText) return lastBills
  lastText = text
  try {
    const bills = JSON.parse(text ?? '[]') as OfflineBill[]
    lastBills = Array.isArray(bills) && bills.length > 0 ? bills : NONE
  } catch {
    lastBills = NONE
  }
  return lastBills
}

function write(bills: OfflineBill[]) {
  if (bills.length === 0) localStorage.removeItem(BILLS_KEY)
  else localStorage.setItem(BILLS_KEY, JSON.stringify(bills))
  listeners.forEach((tell) => tell())
}

function subscribe(onChange: () => void) {
  listeners.add(onChange)
  window.addEventListener('storage', onChange)
  return () => {
    listeners.delete(onChange)
    window.removeEventListener('storage', onChange)
  }
}

export function useOfflineBills(): OfflineBill[] {
  return useSyncExternalStore(subscribe, getOfflineBills, () => NONE)
}

/** False when the phone could not keep it (storage full or blocked): then the bill must stay open. */
export function keepOfflineBill(bill: OfflineBill): boolean {
  try {
    write([...getOfflineBills().filter((b) => b.clientRef !== bill.clientRef), bill])
    // Asks the browser not to clear this app's storage when the phone gets full.
    void navigator.storage?.persist?.().catch(() => undefined)
    return getOfflineBills().some((b) => b.clientRef === bill.clientRef)
  } catch {
    return false
  }
}

export function removeOfflineBill(clientRef: string) {
  write(getOfflineBills().filter((b) => b.clientRef !== clientRef))
}

function setProblem(clientRef: string, problem: OfflineBill['problem']) {
  write(getOfflineBills().map((b) => (b.clientRef === clientRef ? { ...b, problem } : b)))
}

export function makeOfflineBill(input: {
  clientRef: string
  paymentMethod: SalePaymentMethod
  lines: BillLine[]
  userId: number | null
  soldBy: string
  now?: Date
}): OfflineBill {
  const items = input.lines.map(({ item, quantity }) => ({
    vegetableId: Number(item.id),
    nameEn: item.nameEn,
    nameMr: item.nameMr,
    nameHi: item.nameHi,
    baseUnit: item.baseUnit,
    quantity: toApiQty(quantity),
    unitPrice: toApiMoney(item.pricePerUnit ?? 0),
    lineTotal: toApiMoney(mulMoney(item.pricePerUnit ?? 0, quantity)),
  }))
  return {
    clientRef: input.clientRef,
    paymentMethod: input.paymentMethod,
    soldAt: (input.now ?? new Date()).toISOString(),
    userId: input.userId,
    soldBy: input.soldBy,
    items,
    total: toApiMoney(sumMoney(items.map((i) => i.lineTotal))),
  }
}

/** The customer still gets a receipt; the real bill number comes later. */
export function offlineReceipt(bill: OfflineBill): SaleResponse {
  return {
    id: `OFF-${bill.clientRef.replace(/-/g, '').slice(-4).toUpperCase()}`,
    createdAt: bill.soldAt,
    paymentMethod: bill.paymentMethod,
    totalAmount: bill.total,
    soldBy: bill.soldBy,
    items: bill.items.map((i) => ({
      vegetableId: i.vegetableId,
      vegetableName: i.nameEn,
      baseUnit: i.baseUnit,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      lineTotal: i.lineTotal,
    })),
    offline: true,
  }
}

/** No answer, or an answer that only says "the server is not up". The same bill may work later. */
export function isNoConnection(status: number): boolean {
  return status === 0 || status === 408 || status === 429 || status >= 500
}

export interface SendResult {
  saved: number
  refused: number
  /** True when we stopped early; the rest is tried again later. */
  stopped: boolean
}

let sending = false

/** Sends the given bills one after another, oldest first. */
export async function sendOfflineBills(
  clientRefs: string[],
  options: { today?: boolean } = {},
): Promise<SendResult> {
  const result: SendResult = { saved: 0, refused: 0, stopped: false }
  if (sending) return { ...result, stopped: true }
  sending = true
  try {
    for (const ref of clientRefs) {
      const bill = getOfflineBills().find((b) => b.clientRef === ref)
      if (!bill) continue
      try {
        await salesApi.saveOffline(bill, options.today ?? false)
        removeOfflineBill(ref)
        result.saved++
      } catch (err) {
        const { status, code, message } = toApiError(err)
        if (isNoConnection(status) || status === 401 || status === 403) {
          result.stopped = true
          break
        }
        setProblem(ref, { code, message })
        result.refused++
      }
    }
  } finally {
    sending = false
  }
  return result
}

/** The vegetable list of the last good answer, so the counter also opens without internet. */
export function saveCounterList(items: StaffCatalogItem[]) {
  try {
    localStorage.setItem(LIST_KEY, JSON.stringify({ savedAt: Date.now(), items }))
  } catch {
    // Selling with internet still works; only the safety copy is missing.
  }
}

export function loadCounterList(): StaffCatalogItem[] | null {
  try {
    const kept = JSON.parse(localStorage.getItem(LIST_KEY) ?? 'null') as {
      savedAt: number
      items: StaffCatalogItem[]
    } | null
    if (!kept || !Array.isArray(kept.items) || kept.items.length === 0) return null
    return Date.now() - kept.savedAt < LIST_MAX_AGE_MS ? kept.items : null
  } catch {
    return null
  }
}

/** What is really left: bills that still wait here were not taken off the server's stock yet. */
export function withoutWaiting(
  items: StaffCatalogItem[],
  bills: OfflineBill[],
): StaffCatalogItem[] {
  if (bills.length === 0) return items
  const sold = new Map<string, string>()
  for (const line of bills.flatMap((b) => b.items)) {
    const id = String(line.vegetableId)
    sold.set(id, sumMoney([sold.get(id) ?? 0, line.quantity]).toString())
  }
  return items.map((item) => {
    const taken = sold.get(String(item.id))
    if (!taken) return item
    const left = subMoney(item.stock, taken)
    return { ...item, stock: left.gt(0) ? toApiQty(left) : '0' }
  })
}

/** Lines of a refused bill that need more than the app has in stock. */
export function shortLines(bill: OfflineBill, items: StaffCatalogItem[]) {
  const stock = new Map(items.map((i) => [String(i.id), i.stock]))
  return bill.items.flatMap((line) => {
    const has = stock.get(String(line.vegetableId))
    return has !== undefined && dec(line.quantity).gt(dec(has)) ? [{ line, has }] : []
  })
}
