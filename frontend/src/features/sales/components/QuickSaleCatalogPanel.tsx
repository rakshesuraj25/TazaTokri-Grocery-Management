import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LayoutGrid, List, Search, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import type { StaffCatalogItem } from '@/features/catalog/types'
import { getCategoryTheme } from '@/lib/categoryTheme'
import { translateCategory } from '@/lib/i18nFormatters'
import { canSellItem } from '../quickSaleHelpers'
import { QuickSaleTile } from './QuickSaleTile'
import { QuickSaleRow } from './QuickSaleRow'
import {
  getQuickSaleView,
  getRecentItemIds,
  setQuickSaleView,
  sortRecentFirst,
  type QuickSaleView,
} from '../recentItems'
import type { BillLine } from './QuickSaleBill'

/**
 * As many columns as fit in the space left beside the menu and the bill. Screen-width breakpoints
 * do not know about those, and squeezed the cards on a tablet held sideways.
 */
const CARD_GRID =
  'grid grid-cols-[repeat(auto-fill,minmax(min(100%,13.5rem),1fr))] gap-2.5 sm:gap-3'

const EMPTY_IDS: string[] = []

interface QuickSaleCatalogPanelProps {
  search: string
  onSearchChange: (val: string) => void
  category: string
  onCategoryChange: (val: string) => void
  categories: string[]
  isLoading: boolean
  isError: boolean
  onRetry: () => void
  filtered: StaffCatalogItem[]
  syncedLines: BillLine[]
  onAddQty: (item: StaffCatalogItem, baseQty: string) => void
}

export function QuickSaleCatalogPanel({
  search,
  onSearchChange,
  category,
  onCategoryChange,
  categories,
  isLoading,
  isError,
  onRetry,
  filtered,
  syncedLines,
  onAddQty,
}: QuickSaleCatalogPanelProps) {
  const { t } = useTranslation()
  const searchInputRef = useRef<HTMLInputElement>(null)
  const [highlightedIdx, setHighlightedIdx] = useState(0)
  const [view, setView] = useState<QuickSaleView>(getQuickSaleView)
  const changeView = (next: QuickSaleView) => {
    setView(next)
    setQuickSaleView(next)
  }

  // List mode puts the vegetables this counter billed recently at the top (while not searching).
  // The order is only refreshed when a new bill starts, so rows never move under a finger mid-bill.
  const billEmpty = syncedLines.length === 0
  const [recentSnapshot, setRecentSnapshot] = useState<string[]>(getRecentItemIds)
  const [snapshotKey, setSnapshotKey] = useState(`${view}:${billEmpty}`)
  if (snapshotKey !== `${view}:${billEmpty}`) {
    // Take a fresh order only when the bill is empty (start of a sale); keep it while billing.
    setSnapshotKey(`${view}:${billEmpty}`)
    if (billEmpty) setRecentSnapshot(getRecentItemIds())
  }
  const recentIds = view === 'list' ? recentSnapshot : EMPTY_IDS
  const recentSet = useMemo(() => new Set(recentIds), [recentIds])
  const displayed = useMemo(
    () => (view === 'list' && !search.trim() ? sortRecentFirst(filtered, recentIds) : filtered),
    [view, search, filtered, recentIds],
  )

  const clampedIdx = displayed.length > 0 ? Math.min(highlightedIdx, displayed.length - 1) : 0
  const qtyByVegId = useMemo(
    () => new Map(syncedLines.map((l) => [String(l.item.id), l.quantity])),
    [syncedLines],
  )

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return
      const target = e.target as HTMLElement | null
      const tag = target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return
      }
      e.preventDefault()
      searchInputRef.current?.focus()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      if (displayed.length === 0) return
      e.preventDefault()
      setHighlightedIdx((prev) => Math.min(prev + 1, displayed.length - 1))
    } else if (e.key === 'ArrowUp') {
      if (displayed.length === 0) return
      e.preventDefault()
      setHighlightedIdx((prev) => Math.max(prev - 1, 0))
    } else if (e.key === 'Enter') {
      const targetItem = displayed[clampedIdx]
      if (!targetItem) return
      if (canSellItem(targetItem)) {
        e.preventDefault()
        onAddQty(targetItem, '1')
      }
    } else if (e.key === 'Escape') {
      e.preventDefault()
      onSearchChange('')
      setHighlightedIdx(0)
      searchInputRef.current?.blur()
    }
  }

  return (
    <div className="min-w-0 space-y-3">
      <div className="space-y-1.5">
        <div className="relative">
          <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2" />
          <Input
            ref={searchInputRef}
            type="search"
            autoComplete="off"
            value={search}
            onChange={(e) => {
              setHighlightedIdx(0)
              onSearchChange(e.target.value)
            }}
            onKeyDown={handleSearchKeyDown}
            placeholder={t('staff.sale.searchVeg')}
            aria-label={t('staff.sale.searchVeg')}
            className="bg-card pr-10 pl-10"
          />
          {search && (
            <button
              type="button"
              onClick={() => {
                setHighlightedIdx(0)
                onSearchChange('')
              }}
              aria-label={t('common.clear', { defaultValue: 'Clear' })}
              className="touch-target text-muted-foreground hover:text-foreground absolute top-1/2 right-1 inline-flex -translate-y-1/2 items-center justify-center rounded-full"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
        <p className="text-muted-foreground hidden text-[11px] sm:block">
          {t('staff.sale.shortcuts.title')}: <kbd className="bg-muted rounded px-1 py-0.5 font-mono">/</kbd> {t('staff.sale.shortcuts.search')} ·{' '}
          <kbd className="bg-muted rounded px-1 py-0.5 font-mono">↑↓</kbd> {t('staff.sale.shortcuts.select')} ·{' '}
          <kbd className="bg-muted rounded px-1 py-0.5 font-mono">Enter</kbd> {t('staff.sale.shortcuts.add')} ·{' '}
          <kbd className="bg-muted rounded px-1 py-0.5 font-mono">Esc</kbd> {t('staff.sale.shortcuts.clear')} ·{' '}
          <kbd className="bg-muted rounded px-1 py-0.5 font-mono">Ctrl+Enter</kbd> {t('staff.sale.shortcuts.payment')}
        </p>
      </div>

      <div className="flex items-start gap-2">
      <div className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto pb-1">
        {categories.map((cat) => {
          const theme = cat === 'ALL' ? null : getCategoryTheme(cat)
          const active = category === cat
          return (
            <button
              key={cat}
              type="button"
              onClick={() => onCategoryChange(cat)}
              className={`touch-target inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition-colors ${
                active
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-card border-border text-foreground hover:bg-secondary/50'
              }`}
            >
              {theme && (
                <span
                  aria-hidden
                  className={`size-2 rounded-full ${active ? 'bg-primary-foreground' : theme.barClass}`}
                />
              )}
              <span>{cat === 'ALL' ? t('common.all') : translateCategory(cat, t)}</span>
            </button>
          )
        })}
      </div>
        <div
          role="radiogroup"
          aria-label={t('staff.sale.viewLabel')}
          className="border-border bg-card flex shrink-0 rounded-md border p-0.5"
        >
          {(
            [
              ['grid', LayoutGrid, t('staff.sale.viewGrid')],
              ['list', List, t('staff.sale.viewList')],
            ] as const
          ).map(([key, Icon, label]) => (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={view === key}
              aria-label={label}
              title={label}
              data-testid={`quick-sale-view-${key}`}
              onClick={() => changeView(key)}
              className={`inline-flex size-9 items-center justify-center rounded-sm transition-colors ${
                view === key ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Icon className="size-4" aria-hidden />
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div
          data-testid="quick-sale-skeleton-grid"
          className={CARD_GRID}
        >
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="skeleton h-[152px] rounded-2xl" />
          ))}
        </div>
      ) : isError ? (
        <ErrorState onRetry={onRetry} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={t('common.noResults')}
          action={
            search || category !== 'ALL' ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  onSearchChange('')
                  onCategoryChange('ALL')
                }}
              >
                {t('common.resetFilters', { defaultValue: 'Clear filters' })}
              </Button>
            ) : undefined
          }
        />
      ) : view === 'list' ? (
        <ul data-testid="quick-sale-list" className="space-y-1.5">
          {displayed.map((item, idx) => (
            <QuickSaleRow
              key={String(item.id)}
              item={item}
              inBillQty={qtyByVegId.get(String(item.id))}
              highlighted={search.trim().length > 0 && idx === clampedIdx}
              recent={!search.trim() && recentSet.has(String(item.id))}
              onAddQty={onAddQty}
            />
          ))}
        </ul>
      ) : (
        <div
          data-testid="quick-sale-grid"
          className={CARD_GRID}
        >
          {displayed.map((item, idx) => {
            const inBillQty = qtyByVegId.get(String(item.id))
            const isHighlighted = search.trim().length > 0 && idx === clampedIdx
            return (
              <div
                key={String(item.id)}
                className={isHighlighted ? 'ring-primary/60 rounded-2xl ring-2' : undefined}
              >
                <QuickSaleTile
                  item={item}
                  inBillQty={inBillQty}
                  onAddQty={onAddQty}
                />
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
