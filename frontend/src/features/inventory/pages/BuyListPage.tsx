import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, ClipboardList, IndianRupee, ShoppingBag, Truck } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { FilterChips } from '@/components/Filters'
import { PageShell } from '@/components/layout/PageShell'
import { PageHeader } from '@/components/PageHeader'
import { Panel } from '@/components/Panel'
import { ListSkeleton, StatGridSkeleton } from '@/components/Skeletons'
import { Stat, StatGrid } from '@/components/Stat'
import { VegetableImage } from '@/components/VegetableImage'
import { useVegetableName } from '@/hooks/useVegetableName'
import { toApiError } from '@/lib/api'
import { fmtDate } from '@/lib/dates'
import { formatPrice, formatQty } from '@/lib/money'
import { formatQtyWithUnit } from '@/lib/i18nFormatters'
import {
  useBuyList,
  type BuyListSupplierGroup,
  type CoverDays,
  type PurchasePrefill,
} from '../buyListApi'

/** Owner screen: what to buy tomorrow, grouped by the cheapest recent supplier. */
export default function BuyListPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [coverDays, setCoverDays] = useState<CoverDays>(1)
  const query = useBuyList(coverDays)
  const data = query.data

  const startPurchase = (group: BuyListSupplierGroup) => {
    const prefill: PurchasePrefill = {
      supplierId: group.supplierId,
      items: group.lines.map((l) => ({
        vegetableId: l.vegetableId,
        quantity: formatQty(l.suggestedQty),
        ratePerUnit: l.rate != null ? String(l.rate) : '',
      })),
    }
    navigate('/staff/purchases/new', { state: { buyListPrefill: prefill } })
  }

  const urgent =
    data?.groups.reduce(
      (sum, group) => sum + group.lines.filter((line) => line.urgent).length,
      0,
    ) ?? 0

  return (
    <PageShell>
      <PageHeader
        title={t('buyList.title')}
        subtitle={data ? t('buyList.forDate', { date: fmtDate(data.forDate) }) : undefined}
        breadcrumbs={[{ label: t('staff.groups.buy') }, { label: t('buyList.title') }]}
        actions={
          <>
            <span className="text-muted-foreground text-sm">{t('buyList.coverLabel')}</span>
            <FilterChips
              label={t('buyList.coverLabel')}
              value={String(coverDays)}
              onChange={(days) => setCoverDays(Number(days) as CoverDays)}
              options={[1, 2, 3].map((days) => ({
                value: String(days),
                label: t(`buyList.cover${days}`),
                testId: `buy-cover-${days}`,
              }))}
            />
          </>
        }
      />

      {query.isLoading ? (
        <>
          <StatGridSkeleton count={4} />
          <ListSkeleton rows={5} />
        </>
      ) : query.isError ? (
        <ErrorState
          message={toApiError(query.error).message}
          onRetry={() => void query.refetch()}
        />
      ) : !data || data.groups.length === 0 ? (
        <EmptyState
          title={t('buyList.emptyTitle')}
          description={
            data && data.noHistoryCount > 0
              ? t('buyList.noHistory', { count: data.noHistoryCount })
              : t('buyList.emptyDesc')
          }
        />
      ) : (
        <>
          <div data-testid="buy-list-summary">
            <StatGrid>
              <Stat label={t('buyList.items')} value={data.itemCount} icon={<ClipboardList />} />
              <Stat
                label={t('buyList.urgent')}
                value={urgent}
                icon={<AlertTriangle />}
                tone={urgent > 0 ? 'danger' : 'neutral'}
              />
              <Stat
                label={t('nav.suppliers')}
                value={data.groups.filter((group) => group.supplierId != null).length}
                icon={<Truck />}
              />
              <Stat
                label={t('buyList.estimatedTotal')}
                value={formatPrice(data.estimatedTotal)}
                icon={<IndianRupee />}
              />
            </StatGrid>
          </div>

          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
            {data.groups.map((group) => (
              <SupplierCard
                key={group.supplierId ?? 'none'}
                group={group}
                onStart={() => startPurchase(group)}
              />
            ))}
          </div>

          <div className="text-muted-foreground max-w-4xl space-y-1 text-sm">
            {data.noHistoryCount > 0 && (
              <p data-testid="buy-list-no-history">
                {t('buyList.noHistory', { count: data.noHistoryCount })}
              </p>
            )}
            <p>{t('buyList.howItWorks')}</p>
          </div>
        </>
      )}
    </PageShell>
  )
}

function SupplierCard({ group, onStart }: { group: BuyListSupplierGroup; onStart: () => void }) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const noSupplier = group.supplierId == null

  return (
    <Panel
      className="@container lg:only:col-span-2"
      data-testid={`buy-group-${group.supplierId ?? 'none'}`}
      icon={<Truck className="text-muted-foreground" aria-hidden />}
      title={noSupplier ? t('buyList.noSupplier') : (group.supplierName ?? '')}
      description={noSupplier ? t('buyList.noSupplierHint') : undefined}
      action={
        !noSupplier && (
          <span className="money-num font-bold">{formatPrice(group.estimatedTotal)}</span>
        )
      }
    >
      <ul className="grid grid-cols-1 gap-x-10 @4xl:grid-cols-2">
        {group.lines.map((line) => (
          <li
            key={line.vegetableId}
            className="border-border/70 flex items-center justify-between gap-3 border-b py-2 text-sm"
            data-testid={`buy-line-${line.vegetableId}`}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <VegetableImage nameEn={line.nameEn} size="xs" />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="font-semibold break-words">{name(line)}</span>
                  {line.urgent && (
                    <Badge variant="destructive">
                      <AlertTriangle className="size-3" aria-hidden />
                      {t('buyList.urgent')}
                    </Badge>
                  )}
                </div>
                <p className="text-muted-foreground text-xs">
                  {t('buyList.stockAndSales', {
                    stock: formatQtyWithUnit(line.currentStock, line.unit, t),
                    perDay: formatQtyWithUnit(line.avgDailyDemand, line.unit, t),
                  })}
                </p>
              </div>
            </div>
            <div className="shrink-0 text-right">
              <p className="money-num font-bold">
                {formatQtyWithUnit(line.suggestedQty, line.unit, t)}
              </p>
              {line.rate != null && (
                <p className="text-muted-foreground money-num text-xs">
                  {t('buyList.atRate', { rate: formatPrice(line.rate) })}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
      <Button
        type="button"
        className="touch-target mt-auto w-full sm:w-auto sm:self-start"
        onClick={onStart}
        data-testid={`buy-start-${group.supplierId ?? 'none'}`}
      >
        <ShoppingBag className="size-4" aria-hidden />
        {noSupplier ? t('buyList.startPurchaseNoSupplier') : t('buyList.startPurchase')}
      </Button>
    </Panel>
  )
}
