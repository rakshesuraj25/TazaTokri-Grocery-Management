import { useEffect, useState } from 'react'
import { formatInTimeZone } from 'date-fns-tz'
import type { PublicVegetable } from '@/features/catalog/types'
import { resolveCategoryTone, type CategoryTone } from '@/lib/categoryTheme'
import { formatMoney } from '@/lib/money'

/** Category colours that stay clear on the dark board. */
const BOARD_COLOUR: Record<CategoryTone, string> = {
  leafy: 'bg-emerald-400',
  everyday: 'bg-amber-400',
  roots: 'bg-orange-400',
  neutral: 'bg-white/60',
}
export const boardColour = (category: string) => BOARD_COLOUR[resolveCategoryTone(category)]

/** How long each page stays on the TV. */
export const PAGE_MS = 12_000
/** How long it stays after somebody has scrolled or pressed something. */
export const READ_MS = 30_000
/** Without fresh prices for this long, the board says how old they are. */
const OLD_PRICES_MS = 5 * 60_000

export interface BoardPage {
  category: string
  /** 1-based part of a category that needs more than one page */
  part: number
  parts: number
  items: PublicVegetable[]
}

/** Every vegetable with a price, by category. What is sold out stays on the board, at the end of its group. */
export function groupForBoard(items: PublicVegetable[]): Array<[string, PublicVegetable[]]> {
  const groups = new Map<string, PublicVegetable[]>()
  for (const inStock of [true, false]) {
    for (const veg of items) {
      if (veg.pricePerUnit === null || veg.pricePerUnit === undefined) continue
      if (Boolean(veg.inStock) !== inStock) continue
      groups.set(veg.category, [...(groups.get(veg.category) ?? []), veg])
    }
  }
  return Array.from(groups)
}

/** One category per page; a category that does not fit is shared evenly over several pages. */
export function buildBoardPages(items: PublicVegetable[], perPage: number): BoardPage[] {
  return groupForBoard(items).flatMap(([category, vegs]) => {
    const parts = Math.ceil(vegs.length / perPage)
    const onePage = Math.ceil(vegs.length / parts)
    return Array.from({ length: parts }, (_, i) => ({
      category,
      part: i + 1,
      parts,
      items: vegs.slice(i * onePage, (i + 1) * onePage),
    }))
  })
}

/** ₹40.00 → ₹40, but ₹12.50 stays. */
export function formatBoardPrice(value: string | number): string {
  return formatMoney(value).replace(/\.00$/, '')
}

const istDay = (ms: number) => formatInTimeZone(ms, 'Asia/Kolkata', 'yyyy-MM-dd')

/** `old`: say when the prices are from. `expired`: from an earlier day, so do not show them. */
export function priceAge(updatedAt: number, now: number): 'fresh' | 'old' | 'expired' {
  if (istDay(updatedAt) < istDay(now)) return 'expired'
  return now - updatedAt > OLD_PRICES_MS ? 'old' : 'fresh'
}

export interface TvLayout {
  columns: number
  rows: number
  /** One design pixel on a Full HD screen, in real pixels for this screen */
  unit: number
}

/** TV layout for this screen, or null for phones and small screens, which scroll instead. */
export function tvLayoutFor(width: number, height: number): TvLayout | null {
  if (width >= height) {
    if (width < 900 || height < 480) return null
    return { columns: 3, rows: 6, unit: Math.min(width / 1920, height / 1080) }
  }
  if (width < 700) return null
  return { columns: 2, rows: 10, unit: Math.min(width / 1080, height / 1920) }
}

/**
 * Shares the screen between the vegetables of one page. Fewer vegetables get bigger tiles, so the page is always
 * full and the prices can be read from further away.
 */
export function fitPage(layout: TvLayout, count: number): TvLayout & { photo: number } {
  let best = { columns: layout.columns, rows: layout.rows, scale: 0, taller: 1 }
  for (let columns = layout.columns; columns > 0; columns--) {
    const rows = Math.max(Math.ceil(count / columns), Math.ceil(layout.rows / 2))
    const taller = layout.rows / rows
    // In a tall tile a long name may take two lines, so the letters can grow a little more than the width.
    const wider = (layout.columns / columns) * (taller >= 1.4 ? 1.15 : 1)
    const scale = Math.min(taller, wider, 1.6)
    if (scale > best.scale) best = { columns, rows, scale, taller }
  }
  return {
    columns: best.columns,
    rows: best.rows,
    unit: layout.unit * best.scale,
    photo: Math.min(best.taller / best.scale, 1.5),
  }
}

const VIEW_KEY = 'tazatokri.board.view'
export type BoardView = 'pages' | 'list'

/** Pages that change by themselves, or one list with a search box. This screen remembers the choice. */
export function useBoardView(): [BoardView, (view: BoardView) => void] {
  const [view, setView] = useState<BoardView>(() => {
    try {
      return localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'pages'
    } catch {
      return 'pages'
    }
  })
  return [
    view,
    (next) => {
      setView(next)
      try {
        localStorage.setItem(VIEW_KEY, next)
      } catch {
        // Private window: the choice lasts until the page is closed.
      }
    },
  ]
}

export function useTvLayout(): TvLayout | null {
  const [layout, setLayout] = useState(() => tvLayoutFor(window.innerWidth, window.innerHeight))
  useEffect(() => {
    const onResize = () => setLayout(tvLayoutFor(window.innerWidth, window.innerHeight))
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  return layout
}

/** Ask the browser to keep the screen on. Not every TV browser supports it, so failure is fine. */
export function useKeepScreenOn(enabled: boolean): void {
  useEffect(() => {
    if (!enabled || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let stopped = false
    const request = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        const next = await navigator.wakeLock.request('screen')
        if (stopped) void next.release()
        else lock = next
      } catch {
        // Not allowed here (for example battery saver); the TV's own sleep setting applies.
      }
    }
    void request()
    // The browser drops the lock whenever the page is hidden.
    const onVisible = () => void request()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      stopped = true
      document.removeEventListener('visibilitychange', onVisible)
      void lock?.release()
    }
  }, [enabled])
}
