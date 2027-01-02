import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Building2,
  ChevronRight,
  IndianRupee,
  MapPin,
  Pencil,
  Phone,
  Plus,
  ShoppingBag,
  Sprout,
  Truck,
  Wallet,
} from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { FilterSelect, SearchBox } from '@/components/Filters'
import { CardGrid, PageShell, StickyBar } from '@/components/layout/PageShell'
import { LoadMore } from '@/components/LoadMore'
import { PageHeader } from '@/components/PageHeader'
import { Tile } from '@/components/Panel'
import { ListSkeleton, StatGridSkeleton } from '@/components/Skeletons'
import { Stat, StatGrid } from '@/components/Stat'
import { useShowMore } from '@/hooks/useShowMore'
import { fmtDate } from '@/lib/dates'
import { translateApiErrorMessage, translateSupplierType } from '@/lib/i18nFormatters'
import { formatMoney } from '@/lib/money'
import { SupplierFormDialog } from '../components/SupplierFormDialog'
import { SupplierRates } from '../components/SupplierRates'
import { useSupplierDashboard, useUpdateSupplierStatus } from '../hooks'
import type { SupplierSummary, SupplierType } from '../types'

type TypeFilter = 'ALL' | SupplierType
type StatusFilter = 'ALL' | 'ACTIVE' | 'INACTIVE'
type SortKey = 'OUTSTANDING_DESC' | 'PURCHASES_DESC' | 'NAME_ASC'

const TYPE_ICON = { FARMER: Sprout, WHOLESALE_MARKET: Building2, OTHER: Truck }

const SORT: Record<SortKey, (a: SupplierSummary, b: SupplierSummary) => number> = {
  OUTSTANDING_DESC: (a, b) => Number(b.outstandingPayable) - Number(a.outstandingPayable),
  PURCHASES_DESC: (a, b) => Number(b.totalPurchases) - Number(a.totalPurchases),
  NAME_ASC: (a, b) => a.name.localeCompare(b.name),
}

export default function SuppliersPage() {
  const { t } = useTranslation()
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('ALL')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL')
  const [sortBy, setSortBy] = useState<SortKey>('OUTSTANDING_DESC')
  /** The supplier whose details are being changed, or 'new'. */
  const [form, setForm] = useState<SupplierSummary | 'new' | null>(null)
  const dashboard = useSupplierDashboard()
  const updateStatus = useUpdateSupplierStatus()
  const d = dashboard.data

  const filtered = useMemo(() => {
    const words = search.trim().toLowerCase()
    return (d?.suppliers ?? [])
      .filter(
        (s) =>
          (typeFilter === 'ALL' || s.type === typeFilter) &&
          (statusFilter === 'ALL' || s.active === (statusFilter === 'ACTIVE')) &&
          (!words ||
            [s.name, s.phone, s.address].some((text) => text?.toLowerCase().includes(words))),
      )
      .sort(SORT[sortBy])
  }, [d, search, typeFilter, statusFilter, sortBy])
  const more = useShowMore(filtered, 24, `${search}|${typeFilter}|${statusFilter}|${sortBy}`)

  async function toggleStatus(s: SupplierSummary) {
    try {
      await updateStatus.mutateAsync({ id: s.id, active: !s.active })
      toast.success(s.active ? t('suppliers.deactivatedToast') : t('suppliers.activatedToast'))
    } catch (err) {
      toast.error(translateApiErrorMessage(err, t))
    }
  }

  return (
    <PageShell>
      <Tabs defaultValue="list" className="space-y-4">
        <PageHeader
          title={t('staff.purchase.suppliersTitle')}
          count={d?.totalSuppliers}
          breadcrumbs={[
            { label: t('staff.groups.buy') },
            { label: t('staff.purchase.suppliersTitle') },
          ]}
          tabs={
            <TabsList>
              <TabsTrigger value="list">
                <Truck className="mr-1.5 size-4" aria-hidden />
                {t('staff.purchase.suppliersTitle')}
              </TabsTrigger>
              <TabsTrigger value="rates">
                <IndianRupee className="mr-1.5 size-4" aria-hidden />
                {t('suppliers.ratesTitle')}
              </TabsTrigger>
            </TabsList>
          }
          actions={
            <>
              <Button asChild variant="outline" size="sm">
                <Link to="/staff/purchases/new">
                  <ShoppingBag aria-hidden />
                  {t('staff.purchase.newPurchase')}
                </Link>
              </Button>
              <Button type="button" size="sm" onClick={() => setForm('new')}>
                <Plus aria-hidden />
                {t('suppliers.addSupplierTitle')}
              </Button>
            </>
          }
        />

        <TabsContent value="list" className="mt-0 space-y-4">
          {d ? (
            <StatGrid isSlim>
              <Stat
                label={t('suppliers.activeSuppliers')}
                value={d.activeSuppliers}
                icon={<Truck />}
              />
              <Stat
                label={t('suppliers.totalPurchases')}
                value={formatMoney(d.totalPurchases)}
                icon={<ShoppingBag />}
              />
              <Stat
                label={t('suppliers.totalPaid')}
                value={formatMoney(d.totalPayments)}
                icon={<IndianRupee />}
              />
              <Stat
                label={t('suppliers.outstandingPayable')}
                value={formatMoney(d.totalOutstandingPayable)}
                tone={Number(d.totalOutstandingPayable) > 0 ? 'warning' : 'positive'}
                icon={<Wallet />}
                hint={
                  Number(d.totalOutstandingPayable) > 0
                    ? t('suppliers.pendingSettlementHint')
                    : t('suppliers.allSettledHint')
                }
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
                placeholder={t('suppliers.searchPlaceholder')}
              />
            }
          >
            <FilterSelect<TypeFilter>
              label={t('suppliers.filterTypeAria')}
              value={typeFilter}
              onChange={setTypeFilter}
              options={[
                { value: 'ALL', label: t('suppliers.allTypes') },
                { value: 'FARMER', label: t('suppliers.typeFarmer') },
                { value: 'WHOLESALE_MARKET', label: t('suppliers.typeWholesale') },
                { value: 'OTHER', label: t('suppliers.typeOther') },
              ]}
            />
            <FilterSelect<StatusFilter>
              label={t('suppliers.filterStatusAria')}
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: 'ALL', label: t('suppliers.allStatus') },
                { value: 'ACTIVE', label: t('common.active') },
                { value: 'INACTIVE', label: t('common.inactive') },
              ]}
            />
            <FilterSelect<SortKey>
              className="xl:ml-auto"
              label={t('suppliers.sortAria')}
              value={sortBy}
              onChange={setSortBy}
              options={[
                { value: 'OUTSTANDING_DESC', label: t('suppliers.sortOutstanding') },
                { value: 'PURCHASES_DESC', label: t('suppliers.sortPurchases') },
                { value: 'NAME_ASC', label: t('suppliers.sortName') },
              ]}
            />
          </StickyBar>

          {dashboard.isPending ? (
            <ListSkeleton rows={4} />
          ) : dashboard.isError ? (
            <ErrorState
              message={translateApiErrorMessage(dashboard.error, t)}
              onRetry={() => void dashboard.refetch()}
            />
          ) : filtered.length === 0 ? (
            <EmptyState
              title={t('suppliers.emptyListTitle')}
              description={t('suppliers.emptyListDesc')}
            />
          ) : (
            <>
              <CardGrid min="22rem">
                {more.visible.map((s) => (
                  <SupplierCard
                    key={s.id}
                    supplier={s}
                    onEdit={() => setForm(s)}
                    onToggle={() => void toggleStatus(s)}
                  />
                ))}
              </CardGrid>
              <LoadMore
                shown={more.shown}
                total={more.total}
                hasMore={more.hasMore}
                onMore={more.showMore}
              />
            </>
          )}
        </TabsContent>

        <TabsContent value="rates" className="mt-0 space-y-4">
          <SupplierRates />
        </TabsContent>
      </Tabs>

      {form && (
        <SupplierFormDialog supplier={form === 'new' ? null : form} onClose={() => setForm(null)} />
      )}
    </PageShell>
  )
}

function SupplierCard({
  supplier: s,
  onEdit,
  onToggle,
}: {
  supplier: SupplierSummary
  onEdit: () => void
  onToggle: () => void
}) {
  const { t } = useTranslation()
  const TypeIcon = TYPE_ICON[s.type]
  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 space-y-1.5">
          <Link
            to={`/staff/suppliers/${s.id}`}
            className="tap-area block text-base leading-snug font-bold break-words hover:underline"
          >
            {s.name}
          </Link>
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="outline">
              <TypeIcon className="size-3" aria-hidden />
              {translateSupplierType(s.type, t)}
            </Badge>
            {!s.active && <Badge variant="warning">{t('common.inactive')}</Badge>}
          </div>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="touch-target shrink-0"
          onClick={onEdit}
          aria-label={t('suppliers.editAria', { name: s.name })}
          title={t('common.edit')}
        >
          <Pencil aria-hidden />
        </Button>
      </div>

      <div className="text-muted-foreground space-y-1 text-sm">
        {s.phone && (
          <a
            href={`tel:${s.phone}`}
            className="hover:text-primary tap-area flex w-fit items-center gap-1.5"
          >
            <Phone className="size-3.5 shrink-0" aria-hidden /> {s.phone}
          </a>
        )}
        {s.address && (
          <p className="flex items-center gap-1.5">
            <MapPin className="size-3.5 shrink-0" aria-hidden />{' '}
            <span className="min-w-0 break-words">{s.address}</span>
          </p>
        )}
        {s.lastPurchaseDate && (
          <p>{t('suppliers.lastPurchaseHint', { date: fmtDate(s.lastPurchaseDate) })}</p>
        )}
      </div>

      {/* Lakhs do not fit in three boxes on a phone: the balance gets a line of its own there. */}
      <div className="@container mt-auto">
        <div className="grid grid-cols-2 gap-2 @[23rem]:grid-cols-3 @max-[23rem]:[&>*:last-child]:col-span-2">
          <Tile
            label={t('suppliers.purchasesCount', { count: s.purchaseCount })}
            value={formatMoney(s.totalPurchases)}
          />
          <Tile label={t('suppliers.paidLabel')} value={formatMoney(s.totalPayments)} />
          <Tile
            label={t('suppliers.outstandingLabel')}
            value={formatMoney(s.outstandingPayable)}
            tone={Number(s.outstandingPayable) > 0 ? 'warning' : 'neutral'}
          />
        </div>
      </div>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onToggle}>
          {s.active ? t('suppliers.deactivateBtn') : t('suppliers.activateBtn')}
        </Button>
        <Button asChild variant="outline" size="sm">
          <Link to={`/staff/suppliers/${s.id}`}>
            {t('suppliers.detailsBtn')} <ChevronRight aria-hidden />
          </Link>
        </Button>
      </div>
    </Card>
  )
}
