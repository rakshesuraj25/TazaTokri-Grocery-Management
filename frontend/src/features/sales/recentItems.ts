/**
 * Vegetables this counter billed most recently, newest first, kept on this device only.
 * Used to put the usual items at the top of the Quick Sale list.
 */
const KEY = 'tazatokri-qs-recent'
const MAX = 12

export function getRecentItemIds(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(raw) ? raw.map(String).slice(0, MAX) : []
  } catch {
    return []
  }
}

export function rememberRecentItem(id: string | number): void {
  try {
    const key = String(id)
    const next = [key, ...getRecentItemIds().filter((x) => x !== key)].slice(0, MAX)
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    /* storage full or blocked: ordering is only a convenience */
  }
}

/** Recent items first (newest first), everything else keeps its original order. */
export function sortRecentFirst<T extends { id: string | number }>(items: T[], recent: string[]): T[] {
  if (recent.length === 0) return items
  const rank = new Map(recent.map((id, i) => [id, i]))
  return items
    .map((item, idx) => ({ item, idx, r: rank.get(String(item.id)) }))
    .sort((a, b) => {
      if (a.r !== undefined && b.r !== undefined) return a.r - b.r
      if (a.r !== undefined) return -1
      if (b.r !== undefined) return 1
      return a.idx - b.idx
    })
    .map((x) => x.item)
}

export type QuickSaleView = 'grid' | 'list'
const VIEW_KEY = 'tazatokri-qs-view'

export function getQuickSaleView(): QuickSaleView {
  try {
    return localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'grid'
  } catch {
    return 'grid'
  }
}

export function setQuickSaleView(view: QuickSaleView): void {
  try {
    localStorage.setItem(VIEW_KEY, view)
  } catch {
    /* ignore */
  }
}
