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
import { CatalogCardsGrid, CatalogChapter } from '../components/CatalogCardsGrid'
import { CatalogImportDialog } from '../components/CatalogImportDialog'
import { QuickPriceDialog, type QuickPriceTarget } from '../components/QuickPriceDialog'
import { deriveProductVisibility, isNotSoldYet } from '../visibility'
import { matchesVegetableSearch } from '../shopHelpers'
import type { SeedCatalogSummary } from '../defaultCatalog'
import type { StaffCatalogItem, VegetableResponse } from '../types'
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

  /** Every vegetable with what the filters and the chapters need to know about it. */
  const entries = useMemo(
    () =>
      (vegetables.data ?? []).map((veg) => {
        const staffItem = staffByVegId.get(String(veg.id))
        const price = staffItem?.pricePerUnit ?? null
        const stock = staffItem?.stock ?? '0'
        const isUnsold = Boolean(staffItem && isNotSoldYet(staffItem))
        const { code } = deriveProductVisibility({ ...veg, pricePerUnit: price, stock })
        return {
          veg,
          /** Vegetables the shop does not sell yet stand together at the end. */
          chapter: isUnsold ? null : veg.categoryName,
          is: {
            all: true,
            available: veg.available,
            hidden_stocked: code === 'HIDDEN_STOCKED',
            out: !isUnsold && !dec(stock).gt(0),
            noprice: Boolean(staffItem) && price === null,
          } satisfies Record<CatalogStatusFilter, boolean>,
        }
      }),
    [vegetables.data, staffByVegId],
  )

  const counts = useMemo(() => {
    const of = (status: CatalogStatusFilter) => entries.filter(({ is }) => is[status]).length
    return {
      all: of('all'),
      available: of('available'),
      hidden_stocked: of('hidden_stocked'),
      out: of('out'),
      noprice: of('noprice'),
    }
  }, [entries])
  const hiddenStockedCount = counts.hidden_stocked

  const chapters = useMemo(() => {
    const byChapter = new Map<string | null, VegetableResponse[]>(categories.map((c) => [c, []]))
    byChapter.set(null, [])
    for (const { veg, chapter, is } of entries) {
      if (catFilter !== 'ALL' && veg.categoryName !== catFilter) continue
      if (is[statusFilter] && matchesVegetableSearch(veg, search)) byChapter.get(chapter)?.push(veg)
    }
    return [...byChapter].filter(([, items]) => items.length > 0)
  }, [entries, categories, catFilter, statusFilter, search])
  const filtered = useMemo(() => chapters.flatMap(([, items]) => items), [chapters])

  const list = useShowMore(filtered, 24, `${search}|${catFilter}|${statusFilter}`)
  const shown = useMemo(() => new Set(list.visible), [list.visible])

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
        counts={counts}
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
          {chapters.map(([category, items]) => {
            const visible = items.filter((veg) => shown.has(veg))
            return (
              visible.length > 0 && (
                <section key={category ?? ''} className="space-y-3 sm:space-y-4">
                  <CatalogChapter category={category} count={items.length} />
                  <CatalogCardsGrid
                    items={visible}
                    staffByVegId={staffByVegId}
                    isOwner={isOwner}
                    onToggleAvail={handleToggleAvail}
                    onToggleActive={(id, value) => toggleActive.mutate({ id, value })}
                    onQuickPrice={setPriceTarget}
                  />
                </section>
              )
            )
          })}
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
