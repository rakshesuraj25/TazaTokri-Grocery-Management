import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, ShoppingBag, Truck } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { PageHeader } from '@/components/PageHeader'
import { Stat } from '@/components/Stat'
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

  return (
    <div className="mx-auto max-w-4xl space-y-5 p-4 sm:p-5">
      <PageHeader
        title={t('buyList.title')}
        subtitle={data ? t('buyList.forDate', { date: fmtDate(data.forDate) }) : undefined}
        breadcrumbs={[{ label: t('staff.groups.buy', { defaultValue: 'Buy' }) }, { label: t('buyList.title') }]}
        actions={
          <div
            className="bg-muted inline-flex rounded-full p-1"
            role="group"
            aria-label={t('buyList.coverLabel')}
          >
            {([1, 2, 3] as CoverDays[]).map((days) => (
              <Button
                key={days}
                type="button"
                size="sm"
                variant={coverDays === days ? 'default' : 'ghost'}
                className="rounded-full text-xs"
                aria-pressed={coverDays === days}
                data-testid={`buy-cover-${days}`}
                onClick={() => setCoverDays(days)}
              >
                {t(`buyList.cover${days}`)}
              </Button>
            ))}
          </div>
        }
      />

      {query.isLoading ? (
        <Card className="text-muted-foreground rounded-3xl p-6 text-center text-sm">{t('buyList.loading')}</Card>
      ) : query.isError ? (
        <ErrorState message={toApiError(query.error).message} onRetry={() => void query.refetch()} />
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
          <div className="grid grid-cols-2 gap-3" data-testid="buy-list-summary">
            <Stat label={t('buyList.items')} value={data.itemCount} />
            <Stat label={t('buyList.estimatedTotal')} value={formatPrice(data.estimatedTotal)} />
          </div>

          <p className="text-muted-foreground text-sm">{t('buyList.howItWorks')}</p>

          <div className="space-y-4">
            {data.groups.map((group) => (
              <SupplierCard key={group.supplierId ?? 'none'} group={group} onStart={() => startPurchase(group)} />
            ))}
          </div>

          {data.noHistoryCount > 0 && (
            <p className="text-muted-foreground text-sm" data-testid="buy-list-no-history">
              {t('buyList.noHistory', { count: data.noHistoryCount })}
            </p>
          )}
        </>
      )}
    </div>
  )
}

function SupplierCard({ group, onStart }: { group: BuyListSupplierGroup; onStart: () => void }) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const noSupplier = group.supplierId == null

  return (
    <Card className="rounded-3xl border" data-testid={`buy-group-${group.supplierId ?? 'none'}`}>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-2">
        <CardTitle className="flex min-w-0 items-center gap-2 text-base">
          <Truck className="text-muted-foreground size-4 shrink-0" aria-hidden />
          <span className="truncate">{noSupplier ? t('buyList.noSupplier') : group.supplierName}</span>
        </CardTitle>
        {!noSupplier && (
          <span className="money-num text-sm font-semibold">{formatPrice(group.estimatedTotal)}</span>
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        {noSupplier && <p className="text-muted-foreground text-sm">{t('buyList.noSupplierHint')}</p>}
        <ul className="divide-border divide-y">
          {group.lines.map((line) => (
            <li
              key={line.vegetableId}
              className="flex items-center justify-between gap-3 py-2"
              data-testid={`buy-line-${line.vegetableId}`}
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{name(line)}</span>
                  {line.urgent && (
                    <Badge variant="destructive" className="gap-1 text-[11px]">
                      <AlertTriangle className="size-3" aria-hidden />
                      {t('buyList.urgent')}
                    </Badge>
                  )}
                </div>
                <div className="text-muted-foreground text-xs">
                  {t('buyList.stockAndSales', {
                    stock: formatQtyWithUnit(line.currentStock, line.unit, t),
                    perDay: formatQtyWithUnit(line.avgDailyDemand, line.unit, t),
                  })}
                </div>
              </div>
              <div className="shrink-0 text-right">
                <div className="money-num font-semibold">{formatQtyWithUnit(line.suggestedQty, line.unit, t)}</div>
                {line.rate != null && (
                  <div className="text-muted-foreground money-num text-xs">
                    {t('buyList.atRate', { rate: formatPrice(line.rate) })}
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
        <Button
          type="button"
          className="touch-target w-full sm:w-auto"
          onClick={onStart}
          data-testid={`buy-start-${group.supplierId ?? 'none'}`}
        >
          <ShoppingBag className="size-4" aria-hidden />
          {noSupplier ? t('buyList.startPurchaseNoSupplier') : t('buyList.startPurchase')}
        </Button>
      </CardContent>
    </Card>
  )
}
