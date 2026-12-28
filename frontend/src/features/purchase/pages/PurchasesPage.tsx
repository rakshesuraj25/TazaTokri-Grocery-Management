import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  IndianRupee,
  LayoutGrid,
  PackagePlus,
  Plus,
  ShoppingBag,
  Table2,
  Truck,
  Wallet,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { DataTable } from '@/components/DataTable'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { FilterSelect, SearchBox } from '@/components/Filters'
import { CardGrid, PageShell, StickyBar } from '@/components/layout/PageShell'
import { LoadMore } from '@/components/LoadMore'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { PageHeader } from '@/components/PageHeader'
import { ListSkeleton, StatGridSkeleton } from '@/components/Skeletons'
import { Stat, StatGrid } from '@/components/Stat'
import { ViewSwitch } from '@/components/ViewSwitch'
import { useAuthStore } from '@/features/auth/store'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { useVegetableName } from '@/hooks/useVegetableName'
import { fmtDate, todayIST } from '@/lib/dates'
import { formatMoney, formatQty } from '@/lib/money'
import { PurchaseStatusBadge } from '../components/PurchaseStatusBadge'
import { usePurchases, useSupplierDashboard } from '../hooks'
import type { PurchaseResponse } from '../types'

type StatusFilter = 'ALL' | 'COMPLETED' | 'CANCELLED'

export default function PurchasesPage() {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)
  const isOwner = Boolean(user?.roles.includes('OWNER'))
  const [search, setSearch] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [status, setStatus] = useState<StatusFilter>('ALL')
  const [view, setView] = useState<'cards' | 'table'>('cards')
  // The server searches every purchase, not only the ones already on screen.
  const words = useDebouncedValue(search.trim())

  const purchases = usePurchases(
    {
      q: words || undefined,
      from: fromDate || undefined,
      to: toDate || undefined,
      status: status === 'ALL' ? undefined : status,
    },
    isOwner,
  )
  const list = useMemo(() => purchases.data?.pages.flat() ?? [], [purchases.data])
  const filtered = Boolean(words || fromDate || toDate || status !== 'ALL')

  // Totals of all purchases ever, so they do not change while the list is still loading.
  const dashboard = useSupplierDashboard(undefined, undefined, isOwner)
  const totals = dashboard.data
  const purchaseCount = (totals?.suppliers ?? []).reduce(
    (sum, supplier) => sum + supplier.purchaseCount,
    0,
  )

  const resetFilters = () => {
    setSearch('')
    setFromDate('')
    setToDate('')
    setStatus('ALL')
  }

  return (
    <PageShell>
      <PageHeader
        title={t('staff.purchase.purchasesTitle')}
        breadcrumbs={[
          { label: t('staff.groups.buy') },
          { label: t('staff.purchase.purchasesTitle') },
        ]}
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link to="/staff/suppliers">
                <Truck aria-hidden />
                {t('staff.purchase.suppliersTitle')}
              </Link>
            </Button>
            <Button asChild size="sm">
              <Link to="/staff/quick-entry?for=stock">
                <PackagePlus aria-hidden />
                {t('quickEntry.titleStaff')}
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link to="/staff/purchases/new">
                <Plus aria-hidden />
                {t('staff.purchase.newPurchase')}
              </Link>
            </Button>
          </>
        }
      />

      {!isOwner ? (
        <EmptyState
          title={t('staff.purchase.ownerListHint')}
          actionLabel={t('staff.purchase.newPurchase')}
          actionTo="/staff/purchases/new"
        />
      ) : (
        <>
          {totals ? (
            <StatGrid>
              <Stat
                label={t('suppliers.purchaseCount')}
                value={purchaseCount}
                hint={t('purchases.cancelledNotCounted')}
                icon={<ShoppingBag />}
              />
              <Stat
                label={t('staff.purchase.totalCost')}
                value={formatMoney(totals.totalPurchases)}
                icon={<IndianRupee />}
              />
              <Stat
                label={t('suppliers.outstandingPayable')}
                value={formatMoney(totals.totalOutstandingPayable)}
                tone={Number(totals.totalOutstandingPayable) > 0 ? 'warning' : 'positive'}
                icon={<Wallet />}
                to="/staff/suppliers"
              />
              <Stat
                label={t('suppliers.activeSuppliers')}
                value={totals.activeSuppliers}
                icon={<Truck />}
              />
            </StatGrid>
          ) : (
            dashboard.isPending && <StatGridSkeleton count={4} />
          )}

          <StickyBar
            search={
              <SearchBox
                value={search}
                onChange={setSearch}
                placeholder={t('staff.purchase.searchHint')}
              />
            }
          >
            <Input
              type="date"
              aria-label={t('purchases.fromDate')}
              title={t('purchases.fromDate')}
              value={fromDate}
              max={toDate || todayIST()}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-38 shrink-0"
            />
            <span className="text-muted-foreground shrink-0 text-sm">
              {t('reports.toSeparator')}
            </span>
            <Input
              type="date"
              aria-label={t('purchases.toDate')}
              title={t('purchases.toDate')}
              value={toDate}
              min={fromDate}
              max={todayIST()}
              onChange={(e) => setToDate(e.target.value)}
              className="w-38 shrink-0"
            />
            <FilterSelect<StatusFilter>
              label={t('purchases.filterStatus')}
              value={status}
              onChange={setStatus}
              options={[
                { value: 'ALL', label: t('purchases.allStatus') },
                { value: 'COMPLETED', label: t('purchases.statusCompleted') },
                { value: 'CANCELLED', label: t('purchases.statusCancelled') },
              ]}
            />
            <ViewSwitch
              className="xl:ml-auto"
              label={t('common.view')}
              value={view}
              onChange={setView}
              options={[
                { value: 'cards', label: t('purchases.cardsView'), icon: LayoutGrid },
                { value: 'table', label: t('purchases.tableView'), icon: Table2 },
              ]}
            />
          </StickyBar>

          {purchases.isPending ? (
            <ListSkeleton rows={5} />
          ) : purchases.isError && !purchases.data ? (
            <ErrorState onRetry={() => void purchases.refetch()} />
          ) : list.length === 0 ? (
            filtered ? (
              <EmptyState
                title={t('common.noResults')}
                actionLabel={t('common.resetFilters')}
                onAction={resetFilters}
              />
            ) : (
              <EmptyState
                title={t('common.noData')}
                actionLabel={t('staff.purchase.newPurchase')}
                actionTo="/staff/purchases/new"
              />
            )
          ) : (
            <>
              {view === 'table' ? (
                <PurchaseTable purchases={list} />
              ) : (
                <CardGrid min="20rem">
                  {list.map((p) => (
                    <PurchaseCard key={String(p.id)} purchase={p} />
                  ))}
                </CardGrid>
              )}
              <LoadMore
                shown={list.length}
                hasMore={purchases.hasNextPage}
                onMore={() => void purchases.fetchNextPage()}
                loading={purchases.isFetchingNextPage}
                failed={purchases.isFetchNextPageError}
              />
            </>
          )}
        </>
      )}
    </PageShell>
  )
}

function PurchaseCard({ purchase: p }: { purchase: PurchaseResponse }) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  return (
    <Card asChild className="card-press">
      <Link to={`/staff/purchases/${p.id}`} className="flex flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base leading-snug font-bold break-words">{p.supplierName}</h2>
            <p className="text-muted-foreground text-xs">
              {fmtDate(p.purchaseDate)}
              {p.invoiceNumber && ` · ${p.invoiceNumber}`}
            </p>
          </div>
          <MoneyDisplay value={p.totalCost} className="text-primary shrink-0 text-lg font-bold" />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {p.items.slice(0, 3).map((item) => (
            <Badge key={String(item.vegetableId)} variant="secondary" className="max-w-full">
              <span className="truncate">{name({ nameEn: item.vegetableName })}</span>{' '}
              {formatQty(item.quantity)}
            </Badge>
          ))}
          {p.items.length > 3 && <Badge variant="outline">+{p.items.length - 3}</Badge>}
        </div>
        <div className="mt-auto flex items-center justify-between gap-2">
          <span className="text-muted-foreground text-xs">
            {t('suppliers.itemsCount', { count: p.items.length })}
            {Number(p.transportCost) > 0 &&
              ` · ${t('purchases.transport')} ${formatMoney(p.transportCost)}`}
          </span>
          <PurchaseStatusBadge purchase={p} />
        </div>
      </Link>
    </Card>
  )
}

function PurchaseTable({ purchases }: { purchases: PurchaseResponse[] }) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  return (
    <DataTable stacked belowStickyBar aria-label={t('staff.purchase.purchasesTitle')}>
      <thead>
        <tr>
          <th className="text-left">{t('staff.purchase.supplier')}</th>
          <th className="text-left">{t('staff.purchase.purchaseDate')}</th>
          <th className="text-left">{t('orders.items')}</th>
          <th className="text-right">{t('purchases.transport')}</th>
          <th className="text-left">{t('common.status')}</th>
          <th className="text-right">{t('staff.purchase.totalCost')}</th>
        </tr>
      </thead>
      <tbody>
        {purchases.map((p) => (
          <tr key={String(p.id)}>
            <td className="font-semibold">
              <Link to={`/staff/purchases/${p.id}`} className="text-primary hover:underline">
                {p.supplierName}
              </Link>
            </td>
            <td className="whitespace-nowrap">{fmtDate(p.purchaseDate)}</td>
            <td data-wide="" className="text-muted-foreground max-w-xl">
              <span className="line-clamp-2">
                {p.items
                  .map(
                    (item) =>
                      `${name({ nameEn: item.vegetableName })} (${formatQty(item.quantity)})`,
                  )
                  .join(', ')}
              </span>
            </td>
            <td data-label={t('purchases.transport')} className="money-num text-right">
              {formatMoney(p.transportCost)}
            </td>
            <td>
              <PurchaseStatusBadge purchase={p} />
            </td>
            <td data-main="" className="text-right font-bold">
              <MoneyDisplay value={p.totalCost} className="text-primary" />
            </td>
          </tr>
        ))}
      </tbody>
    </DataTable>
  )
}
