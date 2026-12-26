import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Database, EyeOff, FolderTree, MoreHorizontal, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { CardGrid, PageShell } from '@/components/layout/PageShell'
import { LoadMore } from '@/components/LoadMore'
import { PageHeader } from '@/components/PageHeader'
import { useAuthStore } from '@/features/auth/store'
import { useShowMore } from '@/hooks/useShowMore'
import { toApiError } from '@/lib/api'
import { dec } from '@/lib/money'
import { cn } from '@/lib/utils'
import { ProductsTabs } from '../components/ProductsTabs'
import { CatalogToolbar, type CatalogStatusFilter } from '../components/CatalogToolbar'
import { CatalogCardsGrid } from '../components/CatalogCardsGrid'
import { CatalogImportDialog } from '../components/CatalogImportDialog'
import { QuickPriceDialog, type QuickPriceTarget } from '../components/QuickPriceDialog'
import { deriveProductVisibility, isNotSoldYet } from '../visibility'
import { matchesVegetableSearch } from '../shopHelpers'
import type { SeedCatalogSummary } from '../defaultCatalog'
import type { StaffCatalogItem } from '../types'
import {
  useSeedCatalog,
  useStaffCatalog,
  useToggleActive,
  useToggleAvailability,
  useVegetables,
} from '../hooks'

export default function CatalogPage() {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)
  const isOwner = Boolean(user?.roles.includes('OWNER'))

  const vegetables = useVegetables()
  const staffCatalog = useStaffCatalog()
  const toggleAvail = useToggleAvailability()
  const toggleActive = useToggleActive()
  const seedCatalog = useSeedCatalog()

  const [search, setSearch] = useState('')
  const [catFilter, setCatFilter] = useState<string>('ALL')
  const [statusFilter, setStatusFilter] = useState<CatalogStatusFilter>('all')
  const [importDialogOpen, setImportDialogOpen] = useState(false)
  const [lastImportSummary, setLastImportSummary] = useState<SeedCatalogSummary | null>(null)
  const [priceTarget, setPriceTarget] = useState<QuickPriceTarget | null>(null)

  const staffByVegId = useMemo(() => {
    const map = new Map<string, StaffCatalogItem>()
    for (const item of staffCatalog.data ?? []) {
      map.set(String(item.id), item)
    }
    return map
  }, [staffCatalog.data])

  const categories = useMemo(() => {
    const set = new Set<string>()
    for (const v of vegetables.data ?? []) set.add(v.categoryName)
    return Array.from(set)
  }, [vegetables.data])

  const hiddenStockedCount = useMemo(() => {
    let count = 0
    for (const v of vegetables.data ?? []) {
      const staffItem = staffByVegId.get(String(v.id))
      const vis = deriveProductVisibility({
        active: v.active,
        available: v.available,
        pricePerUnit: staffItem?.pricePerUnit ?? null,
        stock: staffItem?.stock ?? '0',
      })
      if (vis.code === 'HIDDEN_STOCKED') count++
    }
    return count
  }, [vegetables.data, staffByVegId])

  const filtered = useMemo(() => {
    return (vegetables.data ?? []).filter((v) => {
      if (catFilter !== 'ALL' && v.categoryName !== catFilter) return false
      const staffItem = staffByVegId.get(String(v.id))
      if (statusFilter === 'available' && !v.available) return false
      if (statusFilter === 'hidden_stocked') {
        const vis = deriveProductVisibility({
          active: v.active,
          available: v.available,
          pricePerUnit: staffItem?.pricePerUnit ?? null,
          stock: staffItem?.stock ?? '0',
        })
        if (vis.code !== 'HIDDEN_STOCKED') return false
      }
      if (statusFilter === 'out') {
        if (dec(staffItem?.stock ?? '0').gt(0) || (staffItem && isNotSoldYet(staffItem)))
          return false
      }
      if (statusFilter === 'noprice' && staffItem?.pricePerUnit !== null) return false
      return matchesVegetableSearch(v, search)
    })
  }, [vegetables.data, catFilter, statusFilter, staffByVegId, search])

  const list = useShowMore(filtered, 24, `${search}|${catFilter}|${statusFilter}`)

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

  const handleConfirmSeedCatalog = () => {
    seedCatalog.mutate(undefined, {
      onSuccess: (summary) => {
        setLastImportSummary(summary)
        setImportDialogOpen(false)
        toast.success(
          t('staff.catalog.importDone', {
            added: summary.vegetablesAdded,
            skipped: summary.vegetablesReused,
          }),
        )
      },
      onError: (err) => {
        toast.error(toApiError(err).message)
      },
    })
  }

  return (
    <PageShell>
      <PageHeader
        title={t('staff.catalog.title')}
        count={vegetables.data?.length}
        breadcrumbs={[{ label: t('staff.groups.products') }, { label: t('staff.catalog.title') }]}
        tabs={<ProductsTabs />}
        actions={
          <>
            <Button asChild variant="outline" size="sm" className="max-sm:hidden">
              <Link to="/staff/categories">
                <FolderTree aria-hidden />
                {t('staff.catalog.categories')}
              </Link>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className={cn('px-2.5 pointer-coarse:h-11', !isOwner && 'sm:hidden')}
                  aria-label={t('common.more')}
                >
                  <MoreHorizontal aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem asChild className="sm:hidden">
                  <Link to="/staff/categories">
                    <FolderTree aria-hidden />
                    {t('staff.catalog.categories')}
                  </Link>
                </DropdownMenuItem>
                {isOwner && (
                  <DropdownMenuItem
                    disabled={seedCatalog.isPending}
                    onSelect={() => setImportDialogOpen(true)}
                  >
                    <Database aria-hidden />
                    {t('staff.catalog.importBtn')}
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
            <Button asChild size="sm">
              <Link to="/staff/catalog/new">
                <Plus aria-hidden />
                {t('staff.catalog.addVeg')}
              </Link>
            </Button>
          </>
        }
      />

      {lastImportSummary && (
        <div
          role="status"
          data-testid="import-summary-banner"
          className="bg-sage/60 border-primary/20 flex flex-wrap items-center justify-between gap-2 rounded-xl border py-2 pr-2 pl-3.5 text-sm"
        >
          <p>
            <strong className="font-semibold">
              {t('staff.catalog.importDone', {
                added: lastImportSummary.vegetablesAdded,
                skipped: lastImportSummary.vegetablesReused,
              })}
            </strong>{' '}
            {lastImportSummary.pricesCreated > 0
              ? t('staff.catalog.importSamplePrices', { count: lastImportSummary.pricesCreated })
              : t('staff.catalog.importNoPrices')}
          </p>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setLastImportSummary(null)}
          >
            {t('common.close')}
          </Button>
        </div>
      )}

      {hiddenStockedCount > 0 && statusFilter !== 'hidden_stocked' && (
        <div
          role="status"
          className="border-turmeric/50 bg-turmeric-light/40 flex flex-wrap items-center justify-between gap-2 rounded-xl border py-2 pr-2 pl-3.5 text-sm"
        >
          <p className="flex min-w-0 flex-1 basis-64 items-center gap-2">
            <EyeOff className="text-warning size-4 shrink-0" aria-hidden />
            {t('staff.catalog.hiddenNotice', { count: hiddenStockedCount })}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setStatusFilter('hidden_stocked')}
          >
            {t('staff.catalog.hiddenShow')}
          </Button>
        </div>
      )}

      <CatalogToolbar
        search={search}
        onSearchChange={setSearch}
        categories={categories}
        catFilter={catFilter}
        onCatFilterChange={setCatFilter}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
      />

      {vegetables.isPending || vegetables.isLoading ? (
        <CardGrid min="18.5rem">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="skeleton h-64 rounded-xl" />
          ))}
        </CardGrid>
      ) : vegetables.isError ? (
        <ErrorState onRetry={() => void vegetables.refetch()} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={t('common.noResults')}
          actionLabel={
            search || catFilter !== 'ALL' || statusFilter !== 'all'
              ? t('common.resetFilters')
              : undefined
          }
          onAction={() => {
            setSearch('')
            setCatFilter('ALL')
            setStatusFilter('all')
          }}
        />
      ) : (
        <>
          <CatalogCardsGrid
            items={list.visible}
            staffByVegId={staffByVegId}
            isOwner={isOwner}
            onToggleAvail={handleToggleAvail}
            onToggleActive={(id, value) => toggleActive.mutate({ id, value })}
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

      <CatalogImportDialog
        open={importDialogOpen}
        onOpenChange={setImportDialogOpen}
        isPending={seedCatalog.isPending}
        onConfirm={handleConfirmSeedCatalog}
      />
    </PageShell>
  )
}
