import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { CheckCircle2, History, Phone, Truck, Users, Wallet } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { FilterChips, SearchBox } from '@/components/Filters'
import { CardGrid, PageShell, StickyBar } from '@/components/layout/PageShell'
import { MoneyRow } from '@/components/MoneyRow'
import { PageHeader } from '@/components/PageHeader'
import { Tile } from '@/components/Panel'
import { StatGridSkeleton } from '@/components/Skeletons'
import { Stat, StatGrid } from '@/components/Stat'
import { useAuthStore } from '@/features/auth/store'
import { fmtDateTime } from '@/lib/dates'
import { translateDeliveryStatus } from '@/lib/i18nFormatters'
import { formatMoney, formatQty } from '@/lib/money'
import { cn } from '@/lib/utils'
import { useRiderHistory, useRiderSummary, type RiderSummary } from '../riderOpsApi'

type RiderFilter = 'ALL' | 'ACTIVE' | 'PENDING_COD'

export default function RiderOperationsPage() {
  const { t } = useTranslation()
  const isOwner = Boolean(useAuthStore((s) => s.user?.roles.includes('OWNER')))

  const summaryQuery = useRiderSummary()
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<RiderFilter>('ALL')
  const [historyTarget, setHistoryTarget] = useState<RiderSummary | null>(null)

  const riders = useMemo(() => summaryQuery.data ?? [], [summaryQuery.data])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return riders.filter((r) => {
      if (filter === 'ACTIVE' && !r.active) return false
      if (filter === 'PENDING_COD' && r.codPendingSettlement <= 0) return false
      return !q || r.fullName.toLowerCase().includes(q) || r.phone.includes(q)
    })
  }, [riders, search, filter])

  const totals = useMemo(
    () => ({
      active: riders.filter((r) => r.active).length,
      onTheWay: riders.reduce((sum, r) => sum + r.assignedCount + r.outForDeliveryCount, 0),
      delivered: riders.reduce((sum, r) => sum + r.deliveredCount, 0),
      pendingCash: riders.reduce((sum, r) => sum + r.codPendingSettlement, 0),
    }),
    [riders],
  )
  const toggleFilter = (value: RiderFilter) => setFilter((now) => (now === value ? 'ALL' : value))

  return (
    <PageShell>
      <PageHeader
        title={t('riders.title')}
        count={summaryQuery.data?.length}
        breadcrumbs={[{ label: t('riders.ordersBreadcrumb') }, { label: t('nav.ridersCod') }]}
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link to="/staff/orders">
                <Truck aria-hidden />
                {t('riders.orderDispatchBtn')}
              </Link>
            </Button>
            {isOwner && (
              <Button asChild size="sm">
                <Link to="/staff/payments">
                  <Wallet aria-hidden />
                  {t('riders.settleCodBtn')}
                </Link>
              </Button>
            )}
          </>
        }
      />

      {summaryQuery.isLoading ? (
        <StatGridSkeleton count={4} />
      ) : (
        <StatGrid>
          <Stat
            label={t('riders.activeRiders')}
            value={totals.active}
            hint={t('riders.totalHint', { count: riders.length })}
            icon={<Users />}
            active={filter === 'ACTIVE'}
            onClick={() => toggleFilter('ACTIVE')}
          />
          <Stat label={t('riders.activeDeliveries')} value={totals.onTheWay} icon={<Truck />} />
          <Stat
            label={t('overview.delivered')}
            value={totals.delivered}
            icon={<CheckCircle2 />}
            tone="positive"
          />
          <Stat
            label={t('riders.pendingCodCash')}
            value={formatMoney(totals.pendingCash)}
            icon={<Wallet />}
            tone={totals.pendingCash > 0 ? 'warning' : 'neutral'}
            active={filter === 'PENDING_COD'}
            onClick={() => toggleFilter('PENDING_COD')}
          />
        </StatGrid>
      )}

      <StickyBar
        search={
          <SearchBox
            value={search}
            onChange={setSearch}
            placeholder={t('riders.searchPlaceholder')}
          />
        }
      >
        <FilterChips
          label={t('common.status')}
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'ALL', label: t('riders.filterAll') },
            { value: 'ACTIVE', label: t('riders.filterActive') },
            { value: 'PENDING_COD', label: t('riders.filterPendingCod') },
          ]}
        />
      </StickyBar>

      {summaryQuery.isLoading ? (
        <CardGrid min="19rem">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="skeleton h-56 rounded-xl" />
          ))}
        </CardGrid>
      ) : summaryQuery.isError ? (
        <ErrorState onRetry={() => void summaryQuery.refetch()} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Users className="size-7" aria-hidden />}
          title={t('riders.emptyTitle')}
          description={riders.length === 0 ? t('riders.emptyDesc') : undefined}
          actionLabel={riders.length > 0 ? t('common.resetFilters') : undefined}
          onAction={() => {
            setSearch('')
            setFilter('ALL')
          }}
        />
      ) : (
        <CardGrid min="19rem">
          {filtered.map((rider) => (
            <RiderCard
              key={rider.userId}
              rider={rider}
              isOwner={isOwner}
              onHistory={() => setHistoryTarget(rider)}
            />
          ))}
        </CardGrid>
      )}

      <RiderHistorySheet rider={historyTarget} onClose={() => setHistoryTarget(null)} />
    </PageShell>
  )
}

function RiderCard({
  rider,
  isOwner,
  onHistory,
}: {
  rider: RiderSummary
  isOwner: boolean
  onHistory: () => void
}) {
  const { t } = useTranslation()
  const hasPendingCash = rider.codPendingSettlement > 0
  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="line-clamp-2 text-base font-semibold break-words">{rider.fullName}</h2>
          <a
            href={`tel:${rider.phone}`}
            className="text-primary inline-flex items-center gap-1 text-sm hover:underline pointer-coarse:min-h-11"
          >
            <Phone className="size-3.5" aria-hidden />
            {rider.phone}
          </a>
        </div>
        <Badge variant={rider.active ? 'success' : 'secondary'}>
          {rider.active ? t('riders.filterActive') : t('riders.inactiveBadge')}
        </Badge>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Tile
          label={t('riders.activeDeliveries')}
          value={rider.assignedCount + rider.outForDeliveryCount}
        />
        <Tile label={t('overview.delivered')} value={rider.deliveredCount} tone="positive" />
        <Tile label={t('riders.successLabel')} value={`${formatQty(rider.completionRate, 1)}%`} />
      </div>

      <dl className="space-y-1.5 text-sm">
        <MoneyRow label={t('overview.codCollected')} value={rider.codCollectedTotal} />
        <MoneyRow label={t('riders.settledToShop')} value={rider.codSettledTotal} />
        <MoneyRow
          total
          label={t('riders.pendingSettlement')}
          value={rider.codPendingSettlement}
          className={cn(hasPendingCash && 'text-turmeric-foreground')}
        />
      </dl>

      <div className="mt-auto flex gap-2 pt-1">
        <Button type="button" size="sm" variant="outline" className="flex-1" onClick={onHistory}>
          <History aria-hidden />
          {t('riders.historyBtn')}
        </Button>
        {isOwner && hasPendingCash && (
          <Button asChild size="sm" className="flex-1">
            <Link to="/staff/payments">{t('riders.settleCodBtn')}</Link>
          </Button>
        )}
      </div>
    </Card>
  )
}

/** The rider's last 30 deliveries, as the server sends them. */
function RiderHistorySheet({
  rider,
  onClose,
}: {
  rider: RiderSummary | null
  onClose: () => void
}) {
  const { t } = useTranslation()
  const history = useRiderHistory(rider ? rider.userId : null)
  const attempts = history.data ?? []
  return (
    <Sheet open={Boolean(rider)} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right">
        {rider && (
          <>
            <SheetHeader>
              <SheetTitle>{t('riders.historyTitle', { name: rider.fullName })}</SheetTitle>
            </SheetHeader>
            {history.isLoading ? (
              <div className="space-y-2 pt-2">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="skeleton h-14" />
                ))}
              </div>
            ) : history.isError ? (
              <ErrorState onRetry={() => void history.refetch()} />
            ) : attempts.length === 0 ? (
              <EmptyState title={t('riders.noAttempts')} />
            ) : (
              <ul className="divide-border divide-y rounded-xl border text-sm">
                {attempts.map((attempt) => (
                  <li key={attempt.id} className="flex items-start justify-between gap-2 p-3">
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-semibold">
                        {t('loyalty.orderRef', { id: attempt.orderId })}
                      </p>
                      <p className="text-muted-foreground text-xs">
                        {fmtDateTime(attempt.assignedAt)}
                      </p>
                      {attempt.failureReason && (
                        <p className="text-destructive text-xs break-words">
                          {attempt.failureReason}
                        </p>
                      )}
                    </div>
                    <Badge
                      variant={
                        attempt.status === 'DELIVERED'
                          ? 'success'
                          : attempt.status === 'FAILED'
                            ? 'destructive'
                            : 'secondary'
                      }
                    >
                      {translateDeliveryStatus(attempt.status, t)}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
