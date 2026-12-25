import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { ArrowDownRight, ArrowUpRight, ChevronDown, type LucideIcon } from 'lucide-react'
import { Badge, type BadgeProps } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { VegetableImage } from '@/components/VegetableImage'
import { useVegetableName } from '@/hooks/useVegetableName'
import { formatDaysOfStock, formatQtyWithUnit, translateUnit } from '@/lib/i18nFormatters'
import { formatMoney, formatQty } from '@/lib/money'
import { cn } from '@/lib/utils'
import type { PurchasePrefill } from '../buyListApi'
import type { ProductDemandInsight, PurchaseAction, SalesTrend, StockoutRisk } from '../insightsApi'

const ACTION: Record<PurchaseAction, { label: string; variant: BadgeProps['variant'] }> = {
  BUY_TODAY: { label: 'insights.actionBuyToday', variant: 'destructive' },
  PURCHASE_SOON: { label: 'insights.actionPurchaseSoon', variant: 'warning' },
  REDUCE_PURCHASE: { label: 'insights.actionReducePurchase', variant: 'warning' },
  STOCK_SUFFICIENT: { label: 'insights.actionStockSufficient', variant: 'success' },
  NO_DATA: { label: 'insights.actionNotEnoughData', variant: 'outline' },
}

const TREND: Record<Exclude<SalesTrend, 'NO_DATA'>, { label: string; icon?: LucideIcon }> = {
  INCREASING: { label: 'insights.increasing', icon: ArrowUpRight },
  STABLE: { label: 'insights.steady' },
  DECREASING: { label: 'insights.decreasing', icon: ArrowDownRight },
}

const RISK_LABEL: Record<StockoutRisk, string> = {
  CRITICAL: 'insights.riskCritical',
  HIGH: 'overview.alertLowStock',
  LOW: 'insights.riskHealthy',
  NO_DATA: 'insights.noSalesData',
}

interface DemandCardProps {
  product: ProductDemandInsight
  /** Days the purchase should last. */
  horizonDays: number
  /** Amount to buy: the advice, or what the owner typed over it. */
  buyQty: string
  onBuyQtyChange: (value: string) => void
}

/** One vegetable on the Demand Insights page: what to do, the numbers behind it, and a way to buy it. */
export function DemandCard({ product: p, horizonDays, buyQty, onBuyQtyChange }: DemandCardProps) {
  const { t } = useTranslation()
  const { name: vegName } = useVegetableName()
  const [open, setOpen] = useState(false)

  const name = vegName({ nameEn: p.name })
  const action = ACTION[p.purchaseAction ?? 'NO_DATA']
  const trend = p.salesTrend === 'NO_DATA' ? null : TREND[p.salesTrend]
  const qty = (value: string | number, decimals?: number) =>
    formatQtyWithUnit(value, p.unit, t, decimals)
  const daysLeft = p.daysRemaining === null ? '—' : formatDaysOfStock(p.daysRemaining, t)
  const isSlow = p.demandCategory === 'SLOW_MOVING'
  const buyId = `buy-${p.vegetableId}`
  const prefill: PurchasePrefill = {
    supplierId: null,
    items: [
      {
        vegetableId: p.vegetableId,
        quantity: Number(buyQty) > 0 ? formatQty(buyQty) : '',
        ratePerUnit: '',
      },
    ],
  }

  const facts: [string, string][] = [
    [t('overview.stockLabel'), qty(p.currentStock)],
    [t('insights.daysLeftLabel'), daysLeft],
    [t('insights.avgDay'), qty(p.avgDailyDemand, 1)],
    [t('insights.sold7d'), qty(p.totalQtySold7d)],
    [t('insights.sold30d'), qty(p.totalQtySold30d)],
    [t('insights.orders'), String(p.orderCount30d)],
  ]

  return (
    <Card className="flex flex-col gap-3 p-3.5">
      <div className="flex items-start gap-3">
        <VegetableImage nameEn={p.name} alt={name} size="sm" />
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-base leading-snug font-bold break-words">{name}</h3>
          <p className="text-muted-foreground mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs">
            <span className={cn(p.stockoutRisk === 'CRITICAL' && 'text-tomato font-semibold')}>
              {t(RISK_LABEL[p.stockoutRisk])}
              {trend && ' ·'}
            </span>
            {trend && (
              <span className="inline-flex items-center gap-0.5">
                {trend.icon && <trend.icon className="size-3.5" aria-hidden />}
                {t(trend.label)}
                {isSlow && ' ·'}
              </span>
            )}
            {isSlow && <span>{t('insights.catSlowMoving')}</span>}
          </p>
        </div>
        <Badge variant={action.variant}>{t(action.label)}</Badge>
      </div>

      <dl className="grid grid-cols-3 gap-x-3 gap-y-2 text-sm">
        {facts.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-muted-foreground text-xs leading-snug break-words">{label}</dt>
            <dd className="money-num font-semibold break-words">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="border-border/70 mt-auto flex items-center gap-2 border-t pt-3">
        <label
          htmlFor={buyId}
          className="text-muted-foreground text-xs font-medium whitespace-nowrap"
        >
          {t('insights.buyLabel', { unit: translateUnit(p.unit, t) })}
        </label>
        <Input
          id={buyId}
          type="number"
          inputMode="decimal"
          step="0.5"
          min="0"
          value={buyQty}
          onChange={(event) => onBuyQtyChange(event.target.value)}
          className="h-9 w-20 min-w-0 px-2 pointer-coarse:h-11"
        />
        <Button asChild size="sm" variant="outline" className="pointer-coarse:h-11">
          <Link to="/staff/purchases/new" state={{ buyListPrefill: prefill }}>
            {t('overview.purchaseBtn')}
          </Link>
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="ml-auto px-2.5 pointer-coarse:h-11"
          aria-expanded={open}
          aria-label={t('insights.toggleDetailsAria', { name })}
          onClick={() => setOpen(!open)}
        >
          <ChevronDown className={cn('transition-transform', open && 'rotate-180')} aria-hidden />
        </Button>
      </div>

      {open && (
        <div className="space-y-2 text-sm">
          <p className="font-medium">
            {p.purchaseAction
              ? t(`insights.reason.${p.purchaseAction}`, {
                  days: daysLeft,
                  perDay: qty(p.avgDailyDemand, 1),
                  qty: qty(p.suggestedPurchaseQty),
                })
              : p.recommendationReason}
          </p>
          <ul className="text-muted-foreground space-y-0.5 text-xs">
            <li>
              {t('insights.sevenDayAvg', {
                qty: formatQty(p.avgDailyLast7d, 1),
                unit: translateUnit(p.unit, t),
              })}
            </li>
            <li>
              {t('insights.thirtyDayAvg', {
                qty: formatQty(p.avgDailyLast30d, 1),
                unit: translateUnit(p.unit, t),
              })}
            </li>
            <li>
              {t('insights.forecastDemand', {
                days: horizonDays,
                qty: formatQty(p.forecastDemand, 1),
                unit: translateUnit(p.unit, t),
              })}
            </li>
            {p.estimatedStockValue !== null && (
              <li>{t('insights.estStockValue', { amount: formatMoney(p.estimatedStockValue) })}</li>
            )}
          </ul>
        </div>
      )}
    </Card>
  )
}
