import { dec } from '@/lib/money'

interface BillLine {
  vegetableId: number | string | null
  quantity: string | number
  ratePerUnit: string | number
}

/**
 * How many lines of the bill the photo reader had right: same vegetable, amount and rate as the saved purchase.
 * A line it missed and a line it made up both count as wrong.
 */
export function photoScore(read: BillLine[], saved: BillLine[]): { lines: number; right: number } {
  const left = [...read]
  let right = 0
  for (const s of saved) {
    const i = left.findIndex(
      (r) =>
        String(r.vegetableId) === String(s.vegetableId) &&
        dec(r.quantity || 0).eq(dec(s.quantity || 0)) &&
        dec(r.ratePerUnit || 0).eq(dec(s.ratePerUnit || 0)),
    )
    if (i < 0) continue
    left.splice(i, 1)
    right++
  }
  return { lines: Math.max(read.length, saved.length), right }
}
