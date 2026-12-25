import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import {
  BarChart3,
  Bike,
  CreditCard,
  Download,
  Gift,
  Package,
  PackageX,
  RefreshCw,
  ShoppingBag,
  Smartphone,
  TrendingUp,
  Trophy,
  Truck,
  Wallet,
} from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { BarList } from '@/components/BarList'
import { DataTable } from '@/components/DataTable'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { FilterChips } from '@/components/Filters'
import { PageShell, StickyBar } from '@/components/layout/PageShell'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { PageHeader } from '@/components/PageHeader'
import { Panel, Tile } from '@/components/Panel'
import { ShortList } from '@/components/ShortList'
import { StatGridSkeleton } from '@/components/Skeletons'
import { Stat, StatGrid } from '@/components/Stat'
import { VegetableImage } from '@/components/VegetableImage'
import { useVegetableName } from '@/hooks/useVegetableName'
import { addDaysIST, fmtDate, fmtDayMonth, todayIST } from '@/lib/dates'
import { translatePaymentChannelLabel } from '@/lib/i18nFormatters'
import { formatMoney, formatQty } from '@/lib/money'
import { useBusinessAnalytics, type BusinessAnalyticsReport } from '../analyticsApi'

const AXIS_TEXT = { fontSize: 12, fill: 'var(--muted-foreground)' }

const TOOLTIP_BOX = {
  background: 'var(--popover)',
  color: 'var(--popover-foreground)',
  border: '1px solid var(--border)',
  borderRadius: 10,
  boxShadow: 'var(--shadow-floating)',
}

type DatePreset = 'TODAY' | 'YESTERDAY' | 'LAST_7' | 'LAST_30' | 'THIS_MONTH' | 'CUSTOM'

function csvEscape(v: string | number): string {
  const s = String(v)
  return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s
}

function exportAnalyticsCsv(report: BusinessAnalyticsReport) {
  const rows: string[] = [
    ['Section', 'Label', 'Orders/Qty', 'Amount (INR)'].map(csvEscape).join(','),
    ['Summary', `Period ${report.from} to ${report.to}`, report.totalOrders, report.totalSales]
      .map(csvEscape)
      .join(','),
    ...report.dailyTrend.map((d) =>
      ['Daily Trend', d.date, d.orderCount, d.totalSales].map(csvEscape).join(','),
    ),
    ...report.paymentBreakdown.map((p) =>
      ['Payment Channel', p.label, p.count, p.amount].map(csvEscape).join(','),
    ),
    ...report.topProducts.map((p) =>
      ['Top Product', p.name, p.quantity, p.revenue].map(csvEscape).join(','),
    ),
  ]
  const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `tazatokri-analytics-${report.from}-to-${report.to}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

export default function BusinessReportsPage() {
  const { t } = useTranslation()
  const { name: vegName } = useVegetableName()
  const today = useMemo(() => todayIST(), [])
  const [preset, setPreset] = useState<DatePreset>('LAST_7')
  const [fromDate, setFromDate] = useState(() => addDaysIST(today, -6))
  const [toDate, setToDate] = useState(() => today)

  const query = useBusinessAnalytics(fromDate, toDate)
  const report = query.data

  const handlePreset = (next: DatePreset) => {
    setPreset(next)
    if (next === 'TODAY') {
      setFromDate(today)
      setToDate(today)
    } else if (next === 'YESTERDAY') {
      const y = addDaysIST(today, -1)
      setFromDate(y)
      setToDate(y)
    } else if (next === 'LAST_7') {
      setFromDate(addDaysIST(today, -6))
      setToDate(today)
    } else if (next === 'LAST_30') {
      setFromDate(addDaysIST(today, -29))
      setToDate(today)
    } else if (next === 'THIS_MONTH') {
      setFromDate(`${today.slice(0, 7)}-01`)
      setToDate(today)
    }
  }

  const presets: { value: DatePreset; label: string }[] = [
    { value: 'TODAY', label: t('reports.presetToday') },
    { value: 'YESTERDAY', label: t('reports.presetYesterday') },
    { value: 'LAST_7', label: t('reports.presetLast7') },
    { value: 'LAST_30', label: t('reports.presetLast30') },
    { value: 'THIS_MONTH', label: t('reports.presetThisMonth') },
    { value: 'CUSTOM', label: t('reports.presetCustom') },
  ]

  return (
    <PageShell>
      <PageHeader
        title={t('nav.businessReports')}
        breadcrumbs={[{ label: t('reports.moneyBreadcrumb') }, { label: t('nav.businessReports') }]}
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void query.refetch()}
              disabled={query.isFetching}
            >
              <RefreshCw className={query.isFetching ? 'animate-spin' : undefined} aria-hidden />
              {t('common.refresh')}
            </Button>
            {report && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => exportAnalyticsCsv(report)}
              >
                <Download aria-hidden />
                {t('reports.exportCsv')}
              </Button>
            )}
          </>
        }
      />

      <StickyBar>
        <FilterChips
          label={t('reports.period')}
          value={preset}
          onChange={handlePreset}
          options={presets}
        />
        {preset === 'CUSTOM' && (
          <div className="flex shrink-0 items-center gap-2">
            <Input
              type="date"
              aria-label={t('reports.fromDate')}
              value={fromDate}
              max={toDate}
              onChange={(e) => e.target.value && setFromDate(e.target.value)}
              className="h-9 w-38 pointer-coarse:h-11"
            />
            <span className="text-muted-foreground text-sm">{t('reports.toSeparator')}</span>
            <Input
              type="date"
              aria-label={t('reports.toDate')}
              value={toDate}
              min={fromDate}
              max={today}
              onChange={(e) => e.target.value && setToDate(e.target.value)}
              className="h-9 w-38 pointer-coarse:h-11"
            />
          </div>
        )}
      </StickyBar>

      {query.isLoading ? (
        <>
          <StatGridSkeleton count={6} />
          <div className="skeleton h-80 rounded-xl" />
        </>
      ) : query.isError || !report ? (
        <ErrorState onRetry={() => void query.refetch()} />
      ) : (
        <>
          {report.totalOrders === 0 && report.purchaseSpend === 0 && (
            <EmptyState
              icon={<BarChart3 className="size-7" aria-hidden />}
              title={t('reports.noSalesEmptyTitle', {
                from: fmtDate(report.from),
                to: fmtDate(report.to),
              })}
              description={t('reports.noSalesEmptyDesc')}
            />
          )}

          <StatGrid>
            <Stat
              label={t('reports.totalSales')}
              value={formatMoney(report.totalSales)}
              hint={t('reports.avgPerDay', { amount: formatMoney(report.averageDailySales) })}
              icon={<TrendingUp />}
              tone="positive"
            />
            <Stat
              label={t('reports.totalOrders')}
              value={report.totalOrders}
              hint={t('reports.posVsOnline', {
                pos: report.posBills,
                online: report.onlineValidOrders,
              })}
              icon={<ShoppingBag />}
            />
            <Stat
              label={t('overview.avgOrderValue')}
              value={formatMoney(report.averageOrderValue)}
              hint={t('reports.itemsSoldHint', { qty: formatQty(report.totalItemsSold) })}
              icon={<BarChart3 />}
            />
            <Stat
              label={t('reports.cashCollections')}
              value={formatMoney(report.cashCollections)}
              hint={t('reports.settledCodHint', { amount: formatMoney(report.codSettledToShop) })}
              icon={<Wallet />}
            />
            <Stat
              label={t('reports.upiDigitalCollections')}
              value={formatMoney(report.upiDigitalCollections)}
              hint={t('reports.refundsHint', { amount: formatMoney(report.totalRefunds) })}
              icon={<Smartphone />}
            />
            <Stat
              label={t('reports.codCollected')}
              value={formatMoney(report.codCollected)}
              hint={t('reports.codPendingHint', {
                amount: formatMoney(report.codPendingSettlement),
              })}
              icon={<Truck />}
              tone={report.codPendingSettlement > 0 ? 'warning' : 'neutral'}
            />
          </StatGrid>

          <div className="grid grid-cols-1 gap-3 xl:grid-cols-3">
            <Panel
              className="xl:col-span-2"
              title={t('reports.dailyTrendTitle')}
              icon={<BarChart3 className="text-primary" aria-hidden />}
              action={
                <ul className="text-muted-foreground hidden items-center gap-3 text-xs sm:flex">
                  <li className="flex items-center gap-1.5">
                    <span className="bg-chart-1 size-2.5 rounded-sm" aria-hidden />{' '}
                    {t('reports.shopPosSeries')}
                  </li>
                  <li className="flex items-center gap-1.5">
                    <span className="bg-chart-2 size-2.5 rounded-sm" aria-hidden />{' '}
                    {t('reports.onlineSeries')}
                  </li>
                </ul>
              }
              description={
                report.highestSalesDay
                  ? t('reports.peakDay', {
                      date: fmtDate(report.highestSalesDay.date),
                      amount: formatMoney(report.highestSalesDay.totalSales),
                    })
                  : undefined
              }
            >
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={report.dailyTrend}
                    margin={{ top: 4, right: 4, bottom: 0, left: 0 }}
                  >
                    <CartesianGrid vertical={false} stroke="var(--border)" />
                    <XAxis
                      dataKey="date"
                      tickFormatter={(day: string) => fmtDayMonth(day)}
                      tick={AXIS_TEXT}
                      tickLine={false}
                      axisLine={{ stroke: 'var(--border)' }}
                      minTickGap={16}
                    />
                    <YAxis
                      width={56}
                      tickFormatter={(rupees: number) => `₹${rupees.toLocaleString('en-IN')}`}
                      tick={AXIS_TEXT}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip
                      formatter={(rupees: unknown) => formatMoney(Number(rupees ?? 0))}
                      labelFormatter={(day) => fmtDate(String(day))}
                      cursor={{ fill: 'var(--surface-subtle)' }}
                      contentStyle={TOOLTIP_BOX}
                      itemStyle={{ color: 'var(--popover-foreground)' }}
                    />
                    <Bar
                      dataKey="posSales"
                      name={t('reports.shopPosSeries')}
                      stackId="day"
                      maxBarSize={24}
                      fill="var(--chart-1)"
                      stroke="var(--card)"
                    />
                    <Bar
                      dataKey="onlineSales"
                      name={t('reports.onlineSeries')}
                      stackId="day"
                      maxBarSize={24}
                      fill="var(--chart-2)"
                      stroke="var(--card)"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Panel>

            <Panel
              title={t('reports.paymentBreakdownTitle')}
              icon={<CreditCard className="text-primary" aria-hidden />}
            >
              <BarList
                label={t('reports.paymentBreakdownTitle')}
                rows={report.paymentBreakdown.map((p) => ({
                  key: p.channel,
                  label: `${translatePaymentChannelLabel(p.label, t)} (${p.count})`,
                  value: Number(p.amount),
                  text: formatMoney(p.amount),
                }))}
              />
            </Panel>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            <Panel
              title={t('reports.onlineOrderBreakdown')}
              icon={<Bike className="text-primary" aria-hidden />}
            >
              <div className="grid grid-cols-2 gap-2">
                <Tile
                  label={t('overview.delivered')}
                  value={report.deliveredOrders}
                  tone="positive"
                />
                <Tile label={t('reports.pending')} value={report.pendingOrders} />
                <Tile
                  label={t('overview.cancelled')}
                  value={report.cancelledOrders}
                  tone={report.cancelledOrders > 0 ? 'danger' : 'neutral'}
                />
                <Tile label={t('reports.refunds')} value={formatMoney(report.totalRefunds)} />
              </div>
            </Panel>

            <Panel
              title={t('reports.inventoryPurchaseSpend')}
              icon={<Package className="text-primary" aria-hidden />}
              action={
                <Button asChild size="sm" variant="ghost" className="-my-1 -mr-2">
                  <Link to="/staff/stock">{t('reports.viewStock')}</Link>
                </Button>
              }
            >
              <div className="grid grid-cols-2 gap-2">
                <Tile
                  label={t('reports.purchaseSpend')}
                  value={formatMoney(report.purchaseSpend)}
                />
                <Tile label={t('reports.vegetablesTracked')} value={report.totalActiveProducts} />
                <Tile
                  label={t('overview.alertLowStock')}
                  value={report.lowStockCount}
                  tone={report.lowStockCount > 0 ? 'warning' : 'neutral'}
                />
                <Tile
                  label={t('overview.alertOutOfStock')}
                  value={report.outOfStockCount}
                  tone={report.outOfStockCount > 0 ? 'danger' : 'neutral'}
                />
              </div>
            </Panel>

            <Panel
              className="md:col-span-2 xl:col-span-1"
              title={t('reports.loyaltyOverview')}
              icon={<Gift className="text-primary" aria-hidden />}
            >
              <div className="grid grid-cols-2 gap-2">
                <Tile
                  label={t('reports.pointsIssued')}
                  value={report.loyaltyPointsIssued ?? 0}
                  tone="positive"
                />
                <Tile
                  label={t('reports.pointsRedeemed')}
                  value={report.loyaltyPointsRedeemed ?? 0}
                />
                <Tile
                  label={t('reports.outstandingLiability')}
                  value={t('reports.ptsUnit', { count: report.loyaltyOutstandingLiability ?? 0 })}
                />
                <Tile
                  label={t('reports.redemptionOrders')}
                  value={report.loyaltyRedemptionOrders ?? 0}
                />
              </div>
            </Panel>
          </div>

          <div className="grid grid-cols-1 items-start gap-3 xl:grid-cols-3">
            <Panel
              className="xl:col-span-2"
              title={t('reports.topSellingProducts')}
              icon={<Trophy className="text-primary" aria-hidden />}
              action={
                report.bestSellingProduct && (
                  <Badge variant="success" className="whitespace-normal">
                    {t('reports.bestProduct', {
                      name: vegName({ nameEn: report.bestSellingProduct.name }),
                    })}
                  </Badge>
                )
              }
            >
              {report.topProducts.length === 0 ? (
                <p className="text-muted-foreground text-sm">{t('reports.noProductSales')}</p>
              ) : (
                <DataTable bare compact belowStickyBar aria-label={t('reports.topSellingProducts')}>
                  <thead>
                    <tr>
                      <th className="text-left">{t('reports.colProduct')}</th>
                      <th className="text-right">{t('reports.colQtySold')}</th>
                      <th className="text-right">{t('reports.colRevenue')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.topProducts.slice(0, 15).map((p) => (
                      <tr key={p.vegetableId}>
                        <td className="font-medium">
                          <span className="flex items-center gap-2.5">
                            <VegetableImage nameEn={p.name} size="xs" className="!size-8" />
                            <span className="min-w-0 break-words">
                              {vegName({ nameEn: p.name })}
                            </span>
                          </span>
                        </td>
                        <td className="money-num text-right">{formatQty(p.quantity)}</td>
                        <td className="text-right">
                          <MoneyDisplay value={p.revenue} className="font-semibold" />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </DataTable>
              )}
            </Panel>

            <Panel
              title={t('reports.zeroSaleProducts', { count: report.zeroSaleProducts.length })}
              icon={<PackageX className="text-tomato" aria-hidden />}
            >
              {report.zeroSaleProducts.length === 0 ? (
                <p className="text-muted-foreground text-sm">{t('reports.allSoldNote')}</p>
              ) : (
                <ShortList items={report.zeroSaleProducts} limit={12}>
                  {(z) => (
                    <li
                      key={z.vegetableId}
                      className="flex items-baseline justify-between gap-3 py-2"
                    >
                      <span className="min-w-0 font-medium break-words">
                        {vegName({ nameEn: z.name })}
                      </span>
                      <span className="text-muted-foreground shrink-0 text-xs">
                        {t('overview.stockLabel')}: {formatQty(z.currentStock)}
                      </span>
                    </li>
                  )}
                </ShortList>
              )}
            </Panel>
          </div>
        </>
      )}
    </PageShell>
  )
}
