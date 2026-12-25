import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ChevronLeft,
  ChevronRight,
  MessageSquareWarning,
  Package,
  PackageX,
  TrendingDown,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DataTable } from '@/components/DataTable'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { PageShell } from '@/components/layout/PageShell'
import { PageHeader } from '@/components/PageHeader'
import { Panel } from '@/components/Panel'
import { StatGridSkeleton, TableSkeleton } from '@/components/Skeletons'
import { Stat, StatGrid } from '@/components/Stat'
import { VegetableImage } from '@/components/VegetableImage'
import { ProductHealthCard } from '@/features/assistant/components/ProductHealthCard'
import { useVegetableName } from '@/hooks/useVegetableName'
import { toApiError } from '@/lib/api'
import { addMonths, fmtDate, fmtMonth, todayIST } from '@/lib/dates'
import { dec, formatPrice } from '@/lib/money'
import { formatQtyWithUnit } from '@/lib/i18nFormatters'
import { cn } from '@/lib/utils'
import { useMissedSales } from '../hooks'
import type { MissedSalesLineDto } from '../types'

/**
 * Owner screen (Phase 5.1): sales the shop could have made this month but did not, per vegetable,
 * and why: packed short, not packed, cancelled, payment ran out of time, or switched off.
 */
export default function MissedSalesPage() {
  const { t } = useTranslation()
  const thisMonth = todayIST().slice(0, 7)
  const [month, setMonth] = useState(thisMonth)
  const query = useMissedSales(month)
  const report = query.data

  return (
    <PageShell>
      <PageHeader
        title={t('missedSales.title')}
        subtitle={t('missedSales.subtitle')}
        breadcrumbs={[{ label: t('staff.groups.money') }, { label: t('missedSales.title') }]}
        actions={
          <div
            className="flex items-center gap-1"
            role="group"
            aria-label={t('missedSales.monthLabel')}
          >
            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label={t('missedSales.prevMonth')}
              data-testid="missed-prev"
              onClick={() => setMonth((m) => addMonths(m, -1))}
            >
              <ChevronLeft className="size-5" aria-hidden />
            </Button>
            <span
              className="min-w-[8.5rem] text-center text-sm font-semibold"
              data-testid="missed-month"
            >
              {fmtMonth(month)}
            </span>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label={t('missedSales.nextMonth')}
              data-testid="missed-next"
              disabled={month >= thisMonth}
              onClick={() => setMonth((m) => addMonths(m, 1))}
            >
              <ChevronRight className="size-5" aria-hidden />
            </Button>
          </div>
        }
      />

      {query.isLoading ? (
        <>
          <StatGridSkeleton count={3} />
          <TableSkeleton rows={6} cols={3} />
        </>
      ) : query.isError || !report ? (
        <ErrorState
          message={toApiError(query.error).message}
          onRetry={() => void query.refetch()}
        />
      ) : (
        <>
          <div data-testid="missed-summary">
            <StatGrid>
              <Stat
                label={t('missedSales.totalMissed')}
                value={formatPrice(report.totals.missedAmount)}
                tone={dec(report.totals.missedAmount).gt(0) ? 'danger' : 'positive'}
                icon={<TrendingDown />}
              />
              <Stat
                label={t('missedSales.ordersAffected')}
                value={report.totals.ordersAffected}
                icon={<Package />}
              />
              <Stat
                label={t('missedSales.complaints')}
                value={report.totals.complaints}
                hint={
                  dec(report.totals.complaintRefunds).gt(0)
                    ? t('missedSales.refunded', {
                        amount: formatPrice(report.totals.complaintRefunds),
                      })
                    : undefined
                }
                tone={report.totals.complaints > 0 ? 'warning' : 'neutral'}
                icon={<MessageSquareWarning />}
              />
            </StatGrid>
          </div>

          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
            <Panel
              title={t('missedSales.reasonsTitle')}
              icon={<PackageX className="text-tomato" aria-hidden />}
              data-testid="missed-reasons"
            >
              <dl className="divide-border/70 divide-y text-sm">
                <Reason
                  label={t('missedSales.reason.shortPacked')}
                  amount={report.totals.shortPackedAmount}
                />
                <Reason
                  label={t('missedSales.reason.notPacked')}
                  amount={report.totals.notPackedAmount}
                />
                <Reason
                  label={t('missedSales.reason.shopCancelled', {
                    count: report.totals.shopCancelledOrders,
                  })}
                  amount={report.totals.shopCancelledAmount}
                />
                <Reason
                  label={t('missedSales.reason.customerCancelled', {
                    count: report.totals.customerCancelledOrders,
                  })}
                  amount={report.totals.customerCancelledAmount}
                />
                <Reason
                  label={t('missedSales.reason.expired', { count: report.totals.expiredOrders })}
                  amount={report.totals.expiredAmount}
                />
                {dec(report.totals.packedExtraAmount).gt(0) && (
                  <Reason
                    label={t('missedSales.reason.packedExtra')}
                    amount={report.totals.packedExtraAmount}
                    plus
                  />
                )}
              </dl>
            </Panel>
            <ProductHealthCard month={month} />
          </div>

          {report.lines.length === 0 ? (
            <EmptyState
              title={t('missedSales.emptyTitle')}
              description={t('missedSales.emptyDesc')}
            />
          ) : (
            <DataTable stacked aria-label={t('missedSales.title')}>
              <thead>
                <tr>
                  <th className="text-left">{t('staff.stock.vegetable')}</th>
                  <th className="text-left">{t('missedSales.whatHappened')}</th>
                  <th className="text-right">{t('missedSales.totalMissed')}</th>
                </tr>
              </thead>
              <tbody>
                {report.lines.map((line) => (
                  <MissedRow key={line.vegetableId} line={line} />
                ))}
              </tbody>
            </DataTable>
          )}

          <p className="text-muted-foreground max-w-4xl text-sm">
            {report.availabilityHistoryFrom
              ? t('missedSales.howItWorks', { date: fmtDate(report.availabilityHistoryFrom) })
              : t('missedSales.howItWorksNoHistory')}
          </p>
        </>
      )}
    </PageShell>
  )
}

function Reason({
  label,
  amount,
  plus = false,
}: {
  label: string
  amount: string
  plus?: boolean
}) {
  const zero = dec(amount).isZero()
  return (
    <div className="flex items-baseline justify-between gap-3 py-2">
      <dt className={zero ? 'text-muted-foreground' : undefined}>{label}</dt>
      <dd
        className={cn(
          'money-num shrink-0 font-semibold',
          zero ? 'text-muted-foreground' : plus && 'text-primary',
        )}
      >
        {plus ? '+' : ''}
        {formatPrice(amount)}
      </dd>
    </div>
  )
}

function MissedRow({ line }: { line: MissedSalesLineDto }) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const qty = (q: string) => formatQtyWithUnit(q, line.baseUnit, t)

  const parts: string[] = []
  if (dec(line.shortPackedQty).gt(0))
    parts.push(t('missedSales.part.shortPacked', { qty: qty(line.shortPackedQty) }))
  if (dec(line.notPackedQty).gt(0))
    parts.push(t('missedSales.part.notPacked', { qty: qty(line.notPackedQty) }))
  if (dec(line.shopCancelledQty).gt(0))
    parts.push(t('missedSales.part.shopCancelled', { qty: qty(line.shopCancelledQty) }))
  if (dec(line.customerCancelledQty).gt(0))
    parts.push(t('missedSales.part.customerCancelled', { qty: qty(line.customerCancelledQty) }))
  if (dec(line.expiredQty).gt(0))
    parts.push(t('missedSales.part.expired', { qty: qty(line.expiredQty) }))

  return (
    <tr data-testid={`missed-${line.vegetableId}`}>
      <td>
        <div className="flex items-center gap-2.5">
          <VegetableImage nameEn={line.nameEn} size="xs" />
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-semibold break-words">{name(line)}</span>
            {line.unavailableDays > 0 && (
              <Badge variant="warning" data-testid={`missed-off-${line.vegetableId}`}>
                {t('missedSales.offDays', { count: line.unavailableDays })}
              </Badge>
            )}
          </div>
        </div>
      </td>
      <td data-wide="">
        {parts.length > 0 && <p className="break-words">{parts.join(' · ')}</p>}
        {line.ordersAffected > 0 && (
          <p className="text-muted-foreground text-xs">
            {t('missedSales.inOrders', { count: line.ordersAffected })}
          </p>
        )}
      </td>
      <td
        data-main=""
        className={cn(
          'money-num text-right font-bold whitespace-nowrap',
          dec(line.missedAmount).gt(0) ? 'text-tomato' : 'text-muted-foreground',
        )}
        data-testid={`missed-amount-${line.vegetableId}`}
      >
        {formatPrice(line.missedAmount)}
      </td>
    </tr>
  )
}
