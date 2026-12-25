import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LayoutGrid, List } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { CategoryChips, SearchBox } from '@/components/Filters'
import { ViewSwitch } from '@/components/ViewSwitch'
import type { StaffCatalogItem } from '@/features/catalog/types'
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
const CARD_GRID = 'grid grid-cols-[repeat(auto-fill,minmax(min(100%,12rem),1fr))] gap-2.5'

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
    <div className="min-w-0 space-y-2">
      {/* Stays under the top bar while the vegetables scroll. */}
      <div className="bg-background tall:sticky tall:top-14 z-20 -mx-3 flex flex-col gap-2 px-3 py-2 sm:-mx-4 sm:px-4 lg:mx-0 lg:px-0 xl:flex-row xl:items-center">
        <SearchBox
          className="xl:max-w-none"
          inputRef={searchInputRef}
          shortcut="/"
          value={search}
          onChange={(value) => {
            setHighlightedIdx(0)
            onSearchChange(value)
          }}
          onKeyDown={handleSearchKeyDown}
          placeholder={t('staff.sale.searchVeg')}
        />
        <div className="flex min-w-0 items-center gap-2">
          <CategoryChips
            className="flex-1"
            categories={categories.filter((c) => c !== 'ALL')}
            value={category}
            onChange={onCategoryChange}
          />
          <ViewSwitch<QuickSaleView>
            label={t('staff.sale.viewLabel')}
            value={view}
            onChange={changeView}
            options={[
              {
                value: 'grid',
                label: t('staff.sale.viewGrid'),
                icon: LayoutGrid,
                testId: 'quick-sale-view-grid',
              },
              {
                value: 'list',
                label: t('staff.sale.viewList'),
                icon: List,
                testId: 'quick-sale-view-list',
              },
            ]}
          />
        </div>
      </div>

      {isLoading ? (
        <div data-testid="quick-sale-skeleton-grid" className={CARD_GRID}>
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={`loading-${i}`} className="skeleton h-35 rounded-xl" />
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
        <ul data-testid="quick-sale-list" className="grid grid-cols-1 gap-1.5 2xl:grid-cols-2">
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
        <div data-testid="quick-sale-grid" className={CARD_GRID}>
          {displayed.map((item, idx) => {
            const inBillQty = qtyByVegId.get(String(item.id))
            const isHighlighted = search.trim().length > 0 && idx === clampedIdx
            return (
              <div
                key={String(item.id)}
                className={
                  isHighlighted ? 'ring-primary/60 rounded-xl ring-2 ring-offset-1' : undefined
                }
              >
                <QuickSaleTile item={item} inBillQty={inBillQty} onAddQty={onAddQty} />
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
