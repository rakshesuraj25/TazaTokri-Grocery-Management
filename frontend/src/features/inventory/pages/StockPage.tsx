import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  Boxes,
  CheckCircle2,
  ClipboardList,
  LayoutGrid,
  MessageCircle,
  MoreHorizontal,
  PackagePlus,
  PackageX,
  Printer,
  Settings2,
  Table2,
} from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { CardGrid, PageShell } from '@/components/layout/PageShell'
import { LoadMore } from '@/components/LoadMore'
import { PageHeader } from '@/components/PageHeader'
import { Stat, StatGrid } from '@/components/Stat'
import { ViewSwitch } from '@/components/ViewSwitch'
import { useShowMore } from '@/hooks/useShowMore'
import { useVegetableName } from '@/hooks/useVegetableName'
import { useAuthStore } from '@/features/auth/store'
import { useStaffCatalog, useToggleAvailability } from '@/features/catalog/hooks'
import { ProductsTabs } from '@/features/catalog/components/ProductsTabs'
import { matchesVegetableSearch } from '@/features/catalog/shopHelpers'
import type { StaffCatalogItem } from '@/features/catalog/types'
import { isNotSoldYet, soldFirst } from '@/features/catalog/visibility'
import {
  DEFAULT_LOW_STOCK_THRESHOLDS,
  getLowStockThresholds,
  isLowStock,
  resetLowStockThresholds,
  setLowStockThresholds,
  type LowStockThresholds,
} from '@/lib/businessRules'
import { todayIST } from '@/lib/dates'
import { dec } from '@/lib/money'
import { AdjustmentDialog, WastageDialog } from '../components/StockModals'
import { StockMovementsSheet } from '../components/StockMovementsSheet'
import { StockToolbar, type StockFilter, type StockSort } from '../components/StockToolbar'
import { StockListView } from '../components/StockListView'
import { WastageReportPanel } from '../components/WastageReportPanel'
import { BusinessIntelligencePanel } from '@/features/report/components/BusinessIntelligencePanel'
import { buildWhatsAppRestockText } from '../restockHelpers'
import {
  QuickPriceDialog,
  type QuickPriceTarget,
} from '@/features/catalog/components/QuickPriceDialog'
import { formatQtyWithUnit } from '@/lib/i18nFormatters'

function safeStockDec(value: string | number | null | undefined) {
  try {
    return dec(value)
  } catch {
    return dec(0)
  }
}

export default function StockPage() {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const user = useAuthStore((s) => s.user)
  const isOwner = Boolean(user?.roles.includes('OWNER'))

  const catalog = useStaffCatalog()
  const toggleAvail = useToggleAvailability()

  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<StockFilter>('all')
  const [category, setCategory] = useState<string>('ALL')
  const [sort, setSort] = useState<StockSort>('name')
  const [view, setView] = useState<'cards' | 'table'>('cards')
  const [showWastageReport, setShowWastageReport] = useState(false)
  const [showBiPanel, setShowBiPanel] = useState(false)
  const [thresholds, setThresholdsState] = useState<LowStockThresholds>(() =>
    getLowStockThresholds(),
  )
  const [thresholdDialogOpen, setThresholdDialogOpen] = useState(false)
  const [draftThresholds, setDraftThresholds] = useState<LowStockThresholds>(thresholds)
  const [wastageTarget, setWastageTarget] = useState<StaffCatalogItem | null>(null)
  const [adjustTarget, setAdjustTarget] = useState<StaffCatalogItem | null>(null)
  const [movementsTarget, setMovementsTarget] = useState<StaffCatalogItem | null>(null)
  const [priceTarget, setPriceTarget] = useState<QuickPriceTarget | null>(null)

  const rawItems = useMemo(() => (Array.isArray(catalog.data) ? catalog.data : []), [catalog.data])

  const categories = useMemo(() => {
    const set = new Set<string>()
    for (const item of rawItems) {
      if (item.category) set.add(item.category)
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [rawItems])

  const { summary, outItems, lowItems } = useMemo(() => {
    let inStockCount = 0
    let notSoldCount = 0
    const outList: StaffCatalogItem[] = []
    const lowList: StaffCatalogItem[] = []

    for (const item of rawItems) {
      const s = safeStockDec(item.stock)
      if (isNotSoldYet(item)) {
        notSoldCount += 1
      } else if (s.lte(0)) {
        outList.push(item)
      } else if (isLowStock(s, item.baseUnit, thresholds)) {
        lowList.push(item)
        inStockCount += 1
      } else {
        inStockCount += 1
      }
    }
    return {
      summary: {
        total: rawItems.length,
        inStock: inStockCount,
        low: lowList.length,
        out: outList.length,
        notSold: notSoldCount,
      },
      outItems: outList,
      lowItems: lowList,
    }
  }, [rawItems, thresholds])

  const filtered = useMemo(() => {
    const list = rawItems.filter((item) => {
      const s = safeStockDec(item.stock)
      if (category !== 'ALL' && item.category !== category) return false
      if (filter === 'out' && (s.gt(0) || isNotSoldYet(item))) return false
      if (filter === 'low' && !isLowStock(s, item.baseUnit, thresholds)) return false
      if (filter === 'in_stock' && s.lte(0)) return false
      if (filter === 'available' && !item.available) return false
      return matchesVegetableSearch(item, search)
    })
    list.sort((a, b) => {
      if (sort === 'stockAsc') return safeStockDec(a.stock).cmp(safeStockDec(b.stock))
      if (sort === 'stockDesc') return safeStockDec(b.stock).cmp(safeStockDec(a.stock))
      return name(a).localeCompare(name(b))
    })
    return soldFirst(list)
  }, [rawItems, category, search, filter, sort, name, thresholds])

  const list = useShowMore(filtered, 24, `${search}|${category}|${filter}|${sort}`)
  const needRestock = [...outItems, ...lowItems]

  const restockText = useMemo(() => buildWhatsAppRestockText(rawItems, todayIST()), [rawItems])

  const handleSaveThresholds = () => {
    const next = setLowStockThresholds(draftThresholds)
    setThresholdsState(next)
    setThresholdDialogOpen(false)
    toast.success(
      t('staff.stock.thresholdsSaved', { defaultValue: 'Low-stock thresholds updated' }),
    )
  }

  const handleResetThresholds = () => {
    const next = resetLowStockThresholds()
    setThresholdsState(next)
    setDraftThresholds(next)
    setThresholdDialogOpen(false)
    toast.success(
      t('staff.stock.thresholdsReset', {
        defaultValue: 'Low-stock thresholds reset to defaults',
      }),
    )
  }

  const handleToggleAvail = (id: string | number, value: boolean) => {
    toggleAvail.mutate(
      { id, value },
      {
        onSuccess: () => {
          toast.success(
            value
              ? t('staff.sale.markedAvailable', { defaultValue: 'Marked available today' })
              : t('staff.sale.markedUnavailable', { defaultValue: 'Marked unavailable today' }),
            {
              duration: 5000,
              action: {
                label: t('common.undo', { defaultValue: 'Undo' }),
                onClick: () => toggleAvail.mutate({ id, value: !value }),
              },
            },
          )
        },
      },
    )
  }

  return (
    <PageShell>
      <PageHeader
        title={t('staff.stock.title')}
        count={rawItems.length}
        breadcrumbs={[{ label: t('staff.groups.stock') }, { label: t('staff.stock.title') }]}
        tabs={<ProductsTabs />}
        actions={
          <>
            <Button size="sm" asChild>
              <Link to="/staff/quick-entry?for=stock">
                <PackagePlus aria-hidden />
                {t('quickEntry.titleStaff')}
              </Link>
            </Button>
            <Button
              type="button"
              variant={showWastageReport ? 'default' : 'outline'}
              size="sm"
              aria-pressed={showWastageReport}
              onClick={() => setShowWastageReport((v) => !v)}
            >
              <ClipboardList aria-hidden />
              {t('staff.stock.wastageReportTitle')}
            </Button>
            <ViewSwitch
              label={t('staff.sale.viewLabel')}
              value={view}
              onChange={setView}
              options={[
                { value: 'cards', label: t('common.cardsView'), icon: LayoutGrid },
                { value: 'table', label: t('common.tableView'), icon: Table2 },
              ]}
            />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant={showBiPanel ? 'default' : 'outline'}
                  size="sm"
                  className="px-2.5 pointer-coarse:h-11"
                  aria-label={t('common.more')}
                >
                  <MoreHorizontal aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem onSelect={() => setShowBiPanel((v) => !v)}>
                  {showBiPanel ? <CheckCircle2 aria-hidden /> : <Boxes aria-hidden />}
                  {t('bi.freshnessAndValuationBtn')}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => {
                    setDraftThresholds(thresholds)
                    setThresholdDialogOpen(true)
                  }}
                >
                  <Settings2 aria-hidden />
                  {t('staff.stock.thresholdsBtn')}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => window.print()}>
                  <Printer aria-hidden />
                  {t('common.print')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        }
      />

      {rawItems.length > 0 && (
        <StatGrid isSlim className="print:hidden">
          <Stat
            label={t('staff.stock.totalProducts')}
            value={summary.total}
            hint={
              summary.notSold > 0
                ? t('staff.stock.notSoldYet', { count: summary.notSold })
                : undefined
            }
            icon={<Boxes />}
            active={filter === 'all'}
            onClick={() => setFilter('all')}
          />
          <Stat
            label={t('common.inStock')}
            value={summary.inStock}
            tone="positive"
            icon={<CheckCircle2 />}
            active={filter === 'in_stock'}
            onClick={() => setFilter('in_stock')}
          />
          <Stat
            label={t('staff.stock.lowStock')}
            value={summary.low}
            tone={summary.low > 0 ? 'warning' : 'neutral'}
            icon={<AlertTriangle />}
            active={filter === 'low'}
            onClick={() => setFilter('low')}
          />
          <Stat
            label={t('common.outOfStock')}
            value={summary.out}
            tone={summary.out > 0 ? 'danger' : 'neutral'}
            icon={<PackageX />}
            active={filter === 'out'}
            onClick={() => setFilter('out')}
          />
        </StatGrid>
      )}

      {needRestock.length > 0 && (
        <div
          role="region"
          aria-label={t('staff.stock.restockNeededTitle')}
          data-testid="restock-alert-banner"
          className="bg-turmeric-light/40 border-turmeric/50 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border py-2 pr-2 pl-3.5 print:hidden"
        >
          <p className="flex items-center gap-2 text-sm font-semibold">
            <AlertTriangle className="text-warning size-4 shrink-0" aria-hidden />
            {t('staff.stock.restockNeededTitle')}
          </p>
          <div className="flex min-w-0 flex-1 basis-72 flex-wrap items-center gap-1.5">
            {needRestock.slice(0, 8).map((v, i) => (
              <Badge key={String(v.id)} variant={i < outItems.length ? 'destructive' : 'warning'}>
                {name(v)} ({formatQtyWithUnit(i < outItems.length ? 0 : v.stock, v.baseUnit, t)})
              </Badge>
            ))}
            {needRestock.length > 8 && (
              <span className="text-muted-foreground text-xs font-medium">
                {t('staff.stock.restockMore', { count: needRestock.length - 8 })}
              </span>
            )}
          </div>
          <Button asChild variant="outline" size="sm" className="pointer-coarse:h-11">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(restockText)}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MessageCircle aria-hidden />
              {t('staff.stock.whatsappRestock')}
            </a>
          </Button>
        </div>
      )}

      {showWastageReport && (
        <div className="print:hidden">
          <WastageReportPanel />
        </div>
      )}

      {showBiPanel && (
        <div className="print:hidden">
          <BusinessIntelligencePanel />
        </div>
      )}

      <StockToolbar
        search={search}
        onSearchChange={setSearch}
        filter={filter}
        onFilterChange={setFilter}
        sort={sort}
        onSortChange={setSort}
        categories={categories}
        category={category}
        onCategoryChange={setCategory}
      />

      {catalog.isPending || catalog.isLoading ? (
        <div data-testid="stock-loading">
          <CardGrid min="19.5rem">
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} className="skeleton h-60 rounded-xl" />
            ))}
          </CardGrid>
        </div>
      ) : catalog.isError ? (
        <ErrorState onRetry={() => void catalog.refetch()} />
      ) : rawItems.length === 0 ? (
        <EmptyState
          title={t('common.noData')}
          actionLabel={t('common.retry')}
          onAction={() => void catalog.refetch()}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={t('common.noResults')}
          actionLabel={
            search || filter !== 'all' || category !== 'ALL' ? t('common.resetFilters') : undefined
          }
          onAction={() => {
            setSearch('')
            setFilter('all')
            setCategory('ALL')
          }}
        />
      ) : (
        <>
          <StockListView
            items={list.visible}
            view={view}
            isOwner={isOwner}
            thresholds={thresholds}
            onToggleAvail={handleToggleAvail}
            onWastage={setWastageTarget}
            onAdjust={setAdjustTarget}
            onMovements={setMovementsTarget}
            onQuickPrice={setPriceTarget}
          />
          <LoadMore
            shown={list.shown}
            total={list.total}
            hasMore={list.hasMore}
            onMore={list.showMore}
          />
        </>
      )}

      <QuickPriceDialog target={priceTarget} onClose={() => setPriceTarget(null)} />
      <WastageDialog vegetable={wastageTarget} onClose={() => setWastageTarget(null)} />
      <AdjustmentDialog vegetable={adjustTarget} onClose={() => setAdjustTarget(null)} />
      <StockMovementsSheet vegetable={movementsTarget} onClose={() => setMovementsTarget(null)} />

      <Dialog open={thresholdDialogOpen} onOpenChange={setThresholdDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {t('staff.stock.thresholdsTitle', {
                defaultValue: 'Low-Stock Warning Thresholds',
              })}
            </DialogTitle>
            <DialogDescription>
              {t('staff.stock.thresholdsDesc', {
                defaultValue:
                  'Products at or below these quantities (and above 0) are highlighted as low stock.',
              })}
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 gap-3 py-2 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="threshold-kg">
                {t('staff.stock.unitThreshold', { unit: t('units.KG') })}
              </Label>
              <Input
                id="threshold-kg"
                type="number"
                min="1"
                step="0.5"
                value={draftThresholds.KG}
                onChange={(e) =>
                  setDraftThresholds((prev) => ({
                    ...prev,
                    KG: Math.max(0.5, Number(e.target.value) || DEFAULT_LOW_STOCK_THRESHOLDS.KG),
                  }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="threshold-bunch">
                {t('staff.stock.unitThreshold', { unit: t('units.BUNCH') })}
              </Label>
              <Input
                id="threshold-bunch"
                type="number"
                min="1"
                step="1"
                value={draftThresholds.BUNCH}
                onChange={(e) =>
                  setDraftThresholds((prev) => ({
                    ...prev,
                    BUNCH: Math.max(
                      1,
                      Number(e.target.value) || DEFAULT_LOW_STOCK_THRESHOLDS.BUNCH,
                    ),
                  }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="threshold-piece">
                {t('staff.stock.unitThreshold', { unit: t('units.PIECE') })}
              </Label>
              <Input
                id="threshold-piece"
                type="number"
                min="1"
                step="1"
                value={draftThresholds.PIECE}
                onChange={(e) =>
                  setDraftThresholds((prev) => ({
                    ...prev,
                    PIECE: Math.max(
                      1,
                      Number(e.target.value) || DEFAULT_LOW_STOCK_THRESHOLDS.PIECE,
                    ),
                  }))
                }
              />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button type="button" variant="ghost" onClick={handleResetThresholds}>
              {t('common.reset', { defaultValue: 'Reset defaults' })}
            </Button>
            <Button type="button" variant="outline" onClick={() => setThresholdDialogOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="button" onClick={handleSaveThresholds}>
              {t('common.save')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageShell>
  )
}
