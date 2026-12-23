import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { PageHeader } from '@/components/PageHeader'
import { ProductHealthCard } from '@/features/assistant/components/ProductHealthCard'
import { Stat } from '@/components/Stat'
import { useVegetableName } from '@/hooks/useVegetableName'
import { toApiError } from '@/lib/api'
import { addMonths, fmtDate, fmtMonth, todayIST } from '@/lib/dates'
import { dec, formatPrice } from '@/lib/money'
import { formatQtyWithUnit } from '@/lib/i18nFormatters'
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
    <div className="mx-auto max-w-4xl space-y-5 p-4 sm:p-5">
      <PageHeader
        title={t('missedSales.title')}
        subtitle={t('missedSales.subtitle')}
        breadcrumbs={[{ label: t('staff.groups.money') }, { label: t('missedSales.title') }]}
        actions={
          <div className="flex items-center gap-1" role="group" aria-label={t('missedSales.monthLabel')}>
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
            <span className="min-w-[8.5rem] text-center text-sm font-semibold" data-testid="missed-month">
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
        <Card className="text-muted-foreground rounded-3xl p-6 text-center text-sm">{t('missedSales.loading')}</Card>
      ) : query.isError || !report ? (
        <ErrorState message={toApiError(query.error).message} onRetry={() => void query.refetch()} />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-3" data-testid="missed-summary">
            <Stat
              label={t('missedSales.totalMissed')}
              value={formatPrice(report.totals.missedAmount)}
              tone={dec(report.totals.missedAmount).gt(0) ? 'danger' : 'positive'}
            />
            <Stat label={t('missedSales.ordersAffected')} value={report.totals.ordersAffected} />
            <Stat
              label={t('missedSales.complaints')}
              value={report.totals.complaints}
              hint={
                dec(report.totals.complaintRefunds).gt(0)
                  ? t('missedSales.refunded', { amount: formatPrice(report.totals.complaintRefunds) })
                  : undefined
              }
              tone={report.totals.complaints > 0 ? 'warning' : 'neutral'}
            />
          </div>

          <ProductHealthCard month={month} />

          <Card className="rounded-3xl border">
            <CardContent className="grid grid-cols-1 gap-x-6 gap-y-2 p-4 text-sm sm:grid-cols-2" data-testid="missed-reasons">
              <Reason label={t('missedSales.reason.shortPacked')} amount={report.totals.shortPackedAmount} />
              <Reason label={t('missedSales.reason.notPacked')} amount={report.totals.notPackedAmount} />
              <Reason
                label={t('missedSales.reason.shopCancelled', { count: report.totals.shopCancelledOrders })}
                amount={report.totals.shopCancelledAmount}
              />
              <Reason
                label={t('missedSales.reason.customerCancelled', { count: report.totals.customerCancelledOrders })}
                amount={report.totals.customerCancelledAmount}
              />
              <Reason
                label={t('missedSales.reason.expired', { count: report.totals.expiredOrders })}
                amount={report.totals.expiredAmount}
              />
              {dec(report.totals.packedExtraAmount).gt(0) && (
                <Reason label={t('missedSales.reason.packedExtra')} amount={report.totals.packedExtraAmount} plus />
              )}
            </CardContent>
          </Card>

          <p className="text-muted-foreground text-sm">
            {report.availabilityHistoryFrom
              ? t('missedSales.howItWorks', { date: fmtDate(report.availabilityHistoryFrom) })
              : t('missedSales.howItWorksNoHistory')}
          </p>

          {report.lines.length === 0 ? (
            <EmptyState title={t('missedSales.emptyTitle')} description={t('missedSales.emptyDesc')} />
          ) : (
            <Card className="rounded-3xl border">
              <CardContent className="p-0">
                <ul className="divide-border divide-y">
                  {report.lines.map((line) => (
                    <MissedRow key={line.vegetableId} line={line} />
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  )
}

function Reason({ label, amount, plus = false }: { label: string; amount: string; plus?: boolean }) {
  const zero = dec(amount).isZero()
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className={zero ? 'text-muted-foreground' : undefined}>{label}</span>
      <span className={`money-num shrink-0 font-medium ${zero ? 'text-muted-foreground' : plus ? 'text-primary' : ''}`}>
        {plus ? '+' : ''}
        {formatPrice(amount)}
      </span>
    </div>
  )
}

function MissedRow({ line }: { line: MissedSalesLineDto }) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const qty = (q: string) => formatQtyWithUnit(q, line.baseUnit, t)

  const parts: string[] = []
  if (dec(line.shortPackedQty).gt(0)) parts.push(t('missedSales.part.shortPacked', { qty: qty(line.shortPackedQty) }))
  if (dec(line.notPackedQty).gt(0)) parts.push(t('missedSales.part.notPacked', { qty: qty(line.notPackedQty) }))
  if (dec(line.shopCancelledQty).gt(0)) parts.push(t('missedSales.part.shopCancelled', { qty: qty(line.shopCancelledQty) }))
  if (dec(line.customerCancelledQty).gt(0))
    parts.push(t('missedSales.part.customerCancelled', { qty: qty(line.customerCancelledQty) }))
  if (dec(line.expiredQty).gt(0)) parts.push(t('missedSales.part.expired', { qty: qty(line.expiredQty) }))

  return (
    <li className="flex items-start justify-between gap-3 px-4 py-3" data-testid={`missed-${line.vegetableId}`}>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium break-words">{name(line)}</span>
          {line.unavailableDays > 0 && (
            <Badge variant="warning" className="text-[11px]" data-testid={`missed-off-${line.vegetableId}`}>
              {t('missedSales.offDays', { count: line.unavailableDays })}
            </Badge>
          )}
        </div>
        {parts.length > 0 && <div className="text-muted-foreground text-xs break-words">{parts.join(' · ')}</div>}
        {line.ordersAffected > 0 && (
          <div className="text-muted-foreground text-xs">{t('missedSales.inOrders', { count: line.ordersAffected })}</div>
        )}
      </div>
      <div
        className={`money-num shrink-0 text-right font-semibold ${dec(line.missedAmount).gt(0) ? 'text-tomato' : 'text-muted-foreground'}`}
        data-testid={`missed-amount-${line.vegetableId}`}
      >
        {formatPrice(line.missedAmount)}
      </div>
    </li>
  )
}
