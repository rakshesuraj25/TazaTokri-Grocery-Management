import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { AlertTriangle, ChevronRight } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { useVegetableName } from '@/hooks/useVegetableName'
import { fmtDate } from '@/lib/dates'
import { dec, formatPrice } from '@/lib/money'
import { formatQtyWithUnit } from '@/lib/i18nFormatters'
import { useDaySummary } from '../hooks'
import type { DaySummaryItem, DaySummaryResponse, DaySummaryWarning } from '../types'

const WARNING_LINK: Record<DaySummaryWarning['code'], string> = {
  CASH_DIFFERENCE: '/staff/cash-closing',
  CANCELLED_BILLS: '/staff/sale',
  BELOW_COST: '/staff/pricing',
  SLOW_MOVERS: '/staff/pricing',
  NEGATIVE_STOCK: '/staff/stock',
}

/**
 * Owner dashboard (Phase 4.3): today's summary written as short sentences from fixed templates in the
 * chosen language, plus warnings that need a look. No AI. Hidden if the summary can't be loaded.
 */
export function DaySummaryCard() {
  const { t } = useTranslation()
  const query = useDaySummary()
  if (!query.data) return null
  const s = query.data

  return (
    <Card className="border-border space-y-3 rounded-2xl border p-4 shadow-[var(--shadow-card)]" data-testid="day-summary">
      <h2 className="text-sm font-bold">{t('daySummary.title')}</h2>
      <SummarySentences s={s} />
      {s.warnings.length > 0 && (
        <div className="space-y-1">
          <h3 className="text-tomato flex items-center gap-1.5 text-sm font-bold">
            <AlertTriangle className="size-4" aria-hidden />
            {t('daySummary.warningsTitle')}
          </h3>
          <ul className="divide-border divide-y" data-testid="day-warnings">
            {s.warnings.map((w) => (
              <li key={w.code}>
                <Link
                  to={WARNING_LINK[w.code]}
                  className="hover:bg-muted/60 -mx-2 flex min-h-11 items-center gap-2.5 rounded-md px-2 py-2 text-sm font-medium"
                  data-testid={`day-warning-${w.code}`}
                >
                  <span aria-hidden className="bg-tomato size-2 shrink-0 rounded-full" />
                  <span className="flex-1">
                    <WarningText w={w} />
                  </span>
                  <ChevronRight className="text-muted-foreground size-4 shrink-0" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  )
}

function SummarySentences({ s }: { s: DaySummaryResponse }) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const qty = (i: DaySummaryItem) => formatQtyWithUnit(i.qty, i.unit, t)
  const sentences: string[] = []

  if (dec(s.sales).lte(0) && s.counterBills === 0 && s.onlineOrders === 0) {
    sentences.push(t('daySummary.quiet'))
  } else {
    const change = s.changePercent == null ? null : dec(s.changePercent)
    sentences.push(
      change == null
        ? t('daySummary.sales', { sales: formatPrice(s.sales) })
        : change.isZero()
          ? t('daySummary.salesSame', { sales: formatPrice(s.sales) })
          : t(change.gt(0) ? 'daySummary.salesUp' : 'daySummary.salesDown', {
              sales: formatPrice(s.sales),
              pct: change.abs().toFixed(0),
              yesterday: formatPrice(s.yesterdaySales),
            }),
    )
    sentences.push(t('daySummary.counts', { bills: s.counterBills, orders: s.onlineOrders }))
    if (s.topSeller) {
      sentences.push(
        t('daySummary.topSeller', {
          name: name(s.topSeller),
          qty: qty(s.topSeller),
          amount: formatPrice(s.topSeller.amount),
        }),
      )
    }
    if (dec(s.profitAfterWastage).abs().gt(0)) {
      sentences.push(t('daySummary.profit', { amount: formatPrice(s.profitAfterWastage) }))
    }
  }
  if (s.mostWasted) {
    sentences.push(
      s.mostWasted.amount != null && dec(s.mostWasted.amount).gt(0)
        ? t('daySummary.mostWasted', {
            name: name(s.mostWasted),
            qty: qty(s.mostWasted),
            amount: formatPrice(s.mostWasted.amount),
          })
        : t('daySummary.mostWastedNoCost', { name: name(s.mostWasted), qty: qty(s.mostWasted) }),
    )
  }
  if (dec(s.wastageCost).gt(0)) {
    sentences.push(t('daySummary.wastageTotal', { amount: formatPrice(s.wastageCost) }))
  }

  return (
    <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed" data-testid="day-sentences">
      {sentences.map((text) => (
        <li key={text}>{text}</li>
      ))}
    </ul>
  )
}

function WarningText({ w }: { w: DaySummaryWarning }) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const names = w.items
    .slice(0, 3)
    .map((i) => name(i))
    .join(', ')
  const more = w.items.length > 3 ? t('daySummary.andMore', { count: w.items.length - 3 }) : ''

  switch (w.code) {
    case 'CASH_DIFFERENCE': {
      const amount = dec(w.amount ?? 0)
      return (
        <>
          {t(amount.isNegative() ? 'daySummary.cashShort' : 'daySummary.cashOver', {
            amount: formatPrice(amount.abs()),
            date: w.date ? fmtDate(w.date) : '',
          })}
        </>
      )
    }
    case 'CANCELLED_BILLS':
      return <>{t('daySummary.cancelledBills', { count: w.count ?? 0 })}</>
    case 'BELOW_COST':
      return <>{t('daySummary.belowCost', { names: names + more })}</>
    case 'SLOW_MOVERS': {
      const value = dec(w.amount ?? 0)
      const vars = { names: names + more, date: w.date ? fmtDate(w.date) : '', amount: formatPrice(value) }
      return <>{t(value.gt(0) ? 'daySummary.slowMoversValue' : 'daySummary.slowMovers', vars)}</>
    }
    case 'NEGATIVE_STOCK':
      return <>{t('daySummary.negativeStock', { names: names + more })}</>
  }
}
