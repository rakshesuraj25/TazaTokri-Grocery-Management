import { useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Clock, Coins, Layers, Leaf, Scale, Tag, TrendingUp } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DataTable } from '@/components/DataTable'
import { ErrorState } from '@/components/EmptyState'
import { FilterChips, SearchBox } from '@/components/Filters'
import { Panel, Tile } from '@/components/Panel'
import { StatGridSkeleton } from '@/components/Skeletons'
import { Stat, StatGrid } from '@/components/Stat'
import {
  MarkdownPriceDialog,
  type MarkdownTargetVegetable,
} from '@/features/pricing/components/MarkdownPriceDialog'
import { useVegetableName, type LocalizedNames } from '@/hooks/useVegetableName'
import { addDaysIST, fmtDate, todayIST } from '@/lib/dates'
import {
  formatDaysOfStock,
  formatQtyWithUnit,
  translatePaymentMethod,
  translateUnit,
} from '@/lib/i18nFormatters'
import { formatInr, formatQty } from '@/lib/money'
import { cn } from '@/lib/utils'
import { useBusinessIntelligenceReport } from '../hooks'
import type { BusinessIntelligenceReportResponse } from '../types'

type DatePreset = 'TODAY' | 'LAST_7' | 'LAST_30' | 'CUSTOM'
type BiTab = 'SALES_PROFIT' | 'VALUATION' | 'MOVEMENTS' | 'BATCHES'

const DAYS_BACK: Record<Exclude<DatePreset, 'CUSTOM'>, number> = {
  TODAY: 0,
  LAST_7: -6,
  LAST_30: -29,
}

/** Owner's detailed look at stock value, stock movement, profit and freshness; opened from the Stock page. */
export function BusinessIntelligencePanel() {
  const { t } = useTranslation()
  const today = useMemo(() => todayIST(), [])
  const [preset, setPreset] = useState<DatePreset>('LAST_7')
  const [fromDate, setFromDate] = useState<string>(() => addDaysIST(today, -6))
  const [toDate, setToDate] = useState<string>(() => today)
  const [activeTab, setActiveTab] = useState<BiTab>('SALES_PROFIT')
  const [search, setSearch] = useState('')
  const [markdownTarget, setMarkdownTarget] = useState<MarkdownTargetVegetable | null>(null)

  const biQuery = useBusinessIntelligenceReport(fromDate, toDate)
  const bi = biQuery.data

  const handlePreset = (next: DatePreset) => {
    setPreset(next)
    if (next === 'CUSTOM') return
    setFromDate(addDaysIST(today, DAYS_BACK[next]))
    setToDate(today)
  }

  return (
    <Panel
      data-testid="business-intelligence-panel"
      title={t('bi.freshnessAndValuationBtn')}
      icon={<Scale className="text-primary" aria-hidden />}
      description={t('bi.subtitle')}
    >
      <div className="flex flex-wrap items-center gap-2">
        <FilterChips<DatePreset>
          label={t('reports.period')}
          value={preset}
          onChange={handlePreset}
          options={[
            { value: 'TODAY', label: t('bi.filterToday') },
            { value: 'LAST_7', label: t('bi.filterLast7') },
            { value: 'LAST_30', label: t('bi.filterLast30') },
            { value: 'CUSTOM', label: t('bi.filterCustom') },
          ]}
        />
        {preset === 'CUSTOM' && (
          <div className="flex items-center gap-2">
            <Input
              type="date"
              aria-label={t('bi.fromDate')}
              value={fromDate}
              max={toDate}
              onChange={(e) => e.target.value && setFromDate(e.target.value)}
              className="h-9 w-38 pointer-coarse:h-11"
            />
            <span className="text-muted-foreground text-sm">{t('reports.toSeparator')}</span>
            <Input
              type="date"
              aria-label={t('bi.toDate')}
              value={toDate}
              min={fromDate}
              max={today}
              onChange={(e) => e.target.value && setToDate(e.target.value)}
              className="h-9 w-38 pointer-coarse:h-11"
            />
          </div>
        )}
      </div>

      {biQuery.isError && !bi && <ErrorState onRetry={() => void biQuery.refetch()} />}
      {biQuery.isLoading && <StatGridSkeleton count={4} />}

      {bi && (
        <>
          <StatGrid>
            <Stat
              label={t('bi.inventoryValueLabel')}
              value={formatInr(bi.inventoryValuation.totalEstimatedValue)}
              hint={t('bi.inventoryValueHint', {
                costed: bi.inventoryValuation.costedVegetablesCount,
                uncosted: bi.inventoryValuation.uncostedVegetablesCount,
              })}
              icon={<Layers />}
            />
            <Stat
              label={t('bi.periodRevenueLabel')}
              value={formatInr(bi.salesPerformance.periodTotalRevenue)}
              hint={t('bi.billsHint', {
                bills: bi.salesPerformance.periodTotalTransactions,
                average: formatInr(bi.salesPerformance.averageTransactionValue),
              })}
              tone="positive"
              icon={<TrendingUp />}
            />
            <Stat
              label={t('bi.grossProfitLabel')}
              value={formatInr(bi.profitability.estimatedGrossProfit)}
              hint={t('bi.marginHint', {
                percent: bi.profitability.grossMarginPercent,
                cost: formatInr(bi.profitability.estimatedCogs),
              })}
              tone={Number(bi.profitability.estimatedGrossProfit) >= 0 ? 'positive' : 'danger'}
              icon={<Coins />}
            />
            <Stat
              label={t('bi.netContributionLabel')}
              value={formatInr(bi.profitability.estimatedNetContribution)}
              hint={t('bi.afterWastageHint', { amount: formatInr(bi.profitability.wastageCost) })}
              tone={Number(bi.profitability.estimatedNetContribution) >= 0 ? 'positive' : 'danger'}
              icon={<Leaf />}
            />
          </StatGrid>

          <div className="flex flex-wrap items-center gap-2 border-t pt-3">
            <FilterChips<BiTab>
              label={t('bi.freshnessAndValuationBtn')}
              value={activeTab}
              onChange={setActiveTab}
              options={[
                { value: 'SALES_PROFIT', label: t('bi.tabSalesProfit') },
                { value: 'VALUATION', label: t('bi.tabValuation') },
                { value: 'MOVEMENTS', label: t('bi.tabMovements') },
                { value: 'BATCHES', label: t('bi.tabBatches') },
              ]}
            />
            {(activeTab === 'VALUATION' || activeTab === 'MOVEMENTS') && (
              <SearchBox
                className="w-full sm:ml-auto sm:w-64 xl:flex-none"
                value={search}
                onChange={setSearch}
                placeholder={t('bi.searchVegetable')}
              />
            )}
          </div>

          {activeTab === 'SALES_PROFIT' && <SalesAndProfit bi={bi} />}
          {activeTab === 'VALUATION' && <Valuation bi={bi} search={search} />}
          {activeTab === 'MOVEMENTS' && <Movements bi={bi} search={search} />}
          {activeTab === 'BATCHES' && <Batches bi={bi} onMarkdown={setMarkdownTarget} />}
        </>
      )}

      <MarkdownPriceDialog target={markdownTarget} onClose={() => setMarkdownTarget(null)} />
    </Panel>
  )
}

interface SectionProps {
  bi: BusinessIntelligenceReportResponse
}

function matches(search: string) {
  const words = search.trim().toLowerCase()
  return (row: LocalizedNames) =>
    !words ||
    [row.nameEn, row.nameMr, row.nameHi].some((name) => name?.toLowerCase().includes(words))
}

function Line({
  label,
  strong = false,
  children,
}: {
  label: string
  strong?: boolean
  children: ReactNode
}) {
  return (
    <div className={cn('flex items-baseline justify-between gap-3 py-1.5', strong && 'font-bold')}>
      <dt className={cn(!strong && 'text-muted-foreground')}>{label}</dt>
      <dd className="money-num shrink-0 text-right font-semibold">{children}</dd>
    </div>
  )
}

function SalesAndProfit({ bi }: SectionProps) {
  const { t } = useTranslation()
  const sales = bi.salesPerformance
  const profit = bi.profitability
  return (
    <div className="grid grid-cols-1 gap-x-6 gap-y-4 text-sm lg:grid-cols-2">
      <section className="space-y-2">
        <h3 className="font-bold">{t('bi.salesChannelBreakdown')}</h3>
        <div className="grid grid-cols-3 gap-2">
          <Tile label={t('bi.todaySales')} value={formatInr(sales.todayRevenue)} />
          <Tile label={t('bi.weekSales')} value={formatInr(sales.weekRevenue)} />
          <Tile label={t('bi.monthSales')} value={formatInr(sales.monthRevenue)} />
        </div>
        <dl className="divide-border/70 divide-y">
          <Line label={`${t('bi.counterQuickSales')} (${sales.counterSalesCount})`}>
            {formatInr(sales.counterSalesRevenue)}
          </Line>
          <Line label={`${t('bi.customerOnlineOrders')} (${sales.onlineOrdersCount})`}>
            {formatInr(sales.onlineOrdersRevenue)}
          </Line>
          {sales.paymentBreakdown.map((pay) => (
            <Line
              key={`${pay.channel}-${pay.method}`}
              label={`${t(pay.channel === 'COUNTER' ? 'reports.shopPosSeries' : 'reports.onlineSeries')} · ${translatePaymentMethod(pay.method, t)} (${pay.transactions})`}
            >
              {formatInr(pay.amount)}
            </Line>
          ))}
        </dl>
      </section>

      <section className="space-y-2">
        <h3 className="font-bold">{t('bi.profitAndMarginTitle')}</h3>
        <dl className="divide-border/70 divide-y">
          <Line label={t('bi.merchandiseRevenue')}>{formatInr(profit.merchandiseRevenue)}</Line>
          <Line label={t('bi.costedMerchRevenue')}>
            {formatInr(profit.costedMerchandiseRevenue)}
          </Line>
          <Line label={t('bi.estimatedCogs')}>− {formatInr(profit.estimatedCogs)}</Line>
          <Line strong label={t('bi.grossProfitLabel')}>
            <span className="text-primary">
              {formatInr(profit.estimatedGrossProfit)} ({profit.grossMarginPercent}%)
            </span>
          </Line>
          <Line label={t('bi.wastageCost')}>
            <span className="text-tomato">− {formatInr(profit.wastageCost)}</span>
          </Line>
          <Line strong label={t('bi.netContributionLabel')}>
            {formatInr(profit.estimatedNetContribution)}
          </Line>
        </dl>
        <p className="text-muted-foreground text-xs">{t('bi.profitabilityEstimateDisclaimer')}</p>
      </section>
    </div>
  )
}

function Valuation({ bi, search }: SectionProps & { search: string }) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  return (
    <DataTable bare aria-label={t('bi.tabValuation')}>
      <thead>
        <tr>
          <th className="text-left">{t('staff.stock.vegetable')}</th>
          <th className="text-right">{t('staff.stock.currentStock')}</th>
          <th className="text-right">{t('bi.avgLandedCost')}</th>
          <th className="text-right">{t('bi.estimatedInventoryValue')}</th>
        </tr>
      </thead>
      <tbody>
        {bi.inventoryValuation.items.filter(matches(search)).map((row) => (
          <tr key={String(row.vegetableId)}>
            <td className="font-medium">{name(row)}</td>
            <td className="money-num text-right whitespace-nowrap">
              {formatQtyWithUnit(row.currentStock, row.baseUnit, t)}
            </td>
            <td className="money-num text-right whitespace-nowrap">
              {row.unitLandedCost !== null ? (
                `${formatInr(row.unitLandedCost)} / ${translateUnit(row.baseUnit, t)}`
              ) : (
                <span className="text-muted-foreground">{t('bi.costUnavailable')}</span>
              )}
            </td>
            <td className="money-num text-right font-semibold whitespace-nowrap">
              {row.estimatedValue !== null ? formatInr(row.estimatedValue) : '—'}
            </td>
          </tr>
        ))}
      </tbody>
    </DataTable>
  )
}

function Movements({ bi, search }: SectionProps & { search: string }) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  return (
    <DataTable bare aria-label={t('bi.tabMovements')}>
      <thead>
        <tr>
          <th className="text-left">{t('staff.stock.vegetable')}</th>
          <th className="text-right">{t('bi.openingStock')}</th>
          <th className="text-right">{t('bi.purchasesIn')}</th>
          <th className="text-right">{t('bi.onlineOrdersOut')}</th>
          <th className="text-right">{t('bi.quickSalesOut')}</th>
          <th className="text-right">{t('bi.wastageOut')}</th>
          <th className="text-right">{t('bi.adjustmentsNet')}</th>
          <th className="text-right">{t('bi.closingStock')}</th>
        </tr>
      </thead>
      <tbody>
        {bi.stockMovements.filter(matches(search)).map((m) => (
          <tr key={String(m.vegetableId)} className="money-num">
            <td className="font-medium">
              {name(m)}{' '}
              <span className="text-muted-foreground text-xs">
                ({translateUnit(m.baseUnit, t)})
              </span>
            </td>
            <td className="text-right">{formatQty(m.openingStock)}</td>
            <td className="text-primary text-right font-medium">+{formatQty(m.purchasesQty)}</td>
            <td className="text-right">−{formatQty(m.onlineSalesNetQty)}</td>
            <td className="text-right">−{formatQty(m.quickSalesQty)}</td>
            <td className="text-tomato text-right">−{formatQty(m.wastageQty)}</td>
            <td className="text-right">{formatQty(m.adjustmentsQty)}</td>
            <td className="text-right font-bold">{formatQty(m.closingStock)}</td>
          </tr>
        ))}
      </tbody>
    </DataTable>
  )
}

function Batches({
  bi,
  onMarkdown,
}: SectionProps & { onMarkdown: (target: MarkdownTargetVegetable) => void }) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  return (
    <div className="space-y-2">
      <p className="text-muted-foreground text-sm">{t('bi.freshnessBatchesHelp')}</p>
      {bi.freshnessBatches.length === 0 ? (
        <p className="text-muted-foreground py-4 text-center text-sm">
          {t('bi.noPurchaseBatches')}
        </p>
      ) : (
        <DataTable bare aria-label={t('bi.tabBatches')}>
          <thead>
            <tr>
              <th className="text-left">{t('bi.batchRef')}</th>
              <th className="text-left">{t('staff.stock.vegetable')}</th>
              <th className="text-left">{t('staff.purchase.supplier')}</th>
              <th className="text-right">{t('bi.batchAge')}</th>
              <th className="text-right">{t('bi.receivedVsRem')}</th>
              <th className="text-right">{t('bi.landedVsSelling')}</th>
              <th className="text-right print:hidden">{t('common.actions')}</th>
            </tr>
          </thead>
          <tbody>
            {bi.freshnessBatches.map((b) => {
              const hasStock = Number(b.estimatedRemainingQuantity) > 0
              return (
                <tr key={String(b.purchaseItemId)}>
                  <td className="whitespace-nowrap">
                    <span className="font-semibold">#{b.purchaseId}</span>{' '}
                    <span className="text-muted-foreground">{fmtDate(b.purchaseDate)}</span>
                  </td>
                  <td className="font-medium">{name({ nameEn: b.vegetableName })}</td>
                  <td className="text-muted-foreground">{b.supplierName}</td>
                  <td className="text-right">
                    <Badge variant={b.daysSincePurchase >= 2 && hasStock ? 'warning' : 'outline'}>
                      <Clock className="size-3" aria-hidden />
                      {b.daysSincePurchase === 0
                        ? t('bi.todayBatch')
                        : formatDaysOfStock(b.daysSincePurchase, t)}
                    </Badge>
                  </td>
                  <td className="money-num text-right whitespace-nowrap">
                    <span className="font-bold">{formatQty(b.estimatedRemainingQuantity)}</span> /{' '}
                    {formatQtyWithUnit(b.receivedQuantity, b.baseUnit, t)}
                  </td>
                  <td className="money-num text-right whitespace-nowrap">
                    {formatInr(b.landedCostPerUnit)} /{' '}
                    {b.currentSellingPrice != null ? formatInr(b.currentSellingPrice) : '—'}
                  </td>
                  <td className="text-right print:hidden">
                    {hasStock && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          onMarkdown({
                            vegetableId: b.vegetableId,
                            nameEn: b.vegetableName,
                            baseUnit: b.baseUnit,
                            currentStock: b.estimatedRemainingQuantity,
                            currentPrice: b.currentSellingPrice,
                            landedCost: b.landedCostPerUnit,
                          })
                        }
                      >
                        <Tag aria-hidden />
                        {t('pricing.markdownAction')}
                      </Button>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </DataTable>
      )}
    </div>
  )
}
