import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import {
  BarChart3,
  Download,
  Package,
  RefreshCw,
  ShoppingBag,
  Smartphone,
  TrendingUp,
  Truck,
  Wallet,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { PageHeader } from '@/components/PageHeader'
import { Stat } from '@/components/Stat'
import { addDaysIST, fmtDate, todayIST } from '@/lib/dates'
import { translatePaymentChannelLabel } from '@/lib/i18nFormatters'
import { formatMoney, formatQty } from '@/lib/money'
import { useBusinessAnalytics, type BusinessAnalyticsReport } from '../analyticsApi'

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

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-3.5 py-4 sm:px-6 sm:py-6">
      <PageHeader
        title={t('reports.title')}
        serif
        breadcrumbs={[
          { label: t('reports.moneyBreadcrumb') },
          { label: t('nav.businessReports') },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-full"
              onClick={() => void query.refetch()}
              disabled={query.isFetching}
            >
              <RefreshCw className={`size-4 ${query.isFetching ? 'animate-spin' : ''}`} aria-hidden />
              {t('common.refresh')}
            </Button>
            {report && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="rounded-full"
                onClick={() => exportAnalyticsCsv(report)}
              >
                <Download className="size-4" aria-hidden />
                {t('reports.exportCsv')}
              </Button>
            )}
          </div>
        }
      />

      {/* Date Filter Bar */}
      <Card className="p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              ['TODAY', t('reports.presetToday')],
              ['YESTERDAY', t('reports.presetYesterday')],
              ['LAST_7', t('reports.presetLast7')],
              ['LAST_30', t('reports.presetLast30')],
              ['THIS_MONTH', t('reports.presetThisMonth')],
              ['CUSTOM', t('reports.presetCustom')],
            ] as const
          ).map(([key, label]) => (
            <Button
              key={key}
              type="button"
              size="sm"
              variant={preset === key ? 'default' : 'outline'}
              className="rounded-full text-xs"
              onClick={() => handlePreset(key)}
            >
              {label}
            </Button>
          ))}

          {preset === 'CUSTOM' && (
            <div className="flex flex-wrap items-center gap-2 pt-1 sm:pt-0">
              <Input
                type="date"
                aria-label={t('reports.fromDate')}
                value={fromDate}
                max={toDate}
                onChange={(e) => e.target.value && setFromDate(e.target.value)}
                className="h-8 w-36 text-xs"
              />
              <span className="text-muted-foreground text-xs">{t('reports.toSeparator')}</span>
              <Input
                type="date"
                aria-label={t('reports.toDate')}
                value={toDate}
                min={fromDate}
                max={today}
                onChange={(e) => e.target.value && setToDate(e.target.value)}
                className="h-8 w-36 text-xs"
              />
            </div>
          )}
        </div>
      </Card>

      {query.isLoading ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="skeleton h-24 rounded-2xl" />
          ))}
        </div>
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

          {/* KPI Cards */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            <Stat
              label={t('reports.totalSales')}
              value={formatMoney(report.totalSales)}
              hint={t('reports.avgPerDay', { amount: formatMoney(report.averageDailySales) })}
              icon={<TrendingUp className="size-5" />}
              tone="positive"
            />
            <Stat
              label={t('reports.totalOrders')}
              value={String(report.totalOrders)}
              hint={t('reports.posVsOnline', {
                pos: report.posBills,
                online: report.onlineValidOrders,
              })}
              icon={<ShoppingBag className="size-5" />}
            />
            <Stat
              label={t('overview.avgOrderValue')}
              value={formatMoney(report.averageOrderValue)}
              hint={t('reports.itemsSoldHint', { qty: formatQty(report.totalItemsSold) })}
              icon={<BarChart3 className="size-5" />}
            />
            <Stat
              label={t('reports.cashCollections')}
              value={formatMoney(report.cashCollections)}
              hint={t('reports.settledCodHint', { amount: formatMoney(report.codSettledToShop) })}
              icon={<Wallet className="size-5" />}
            />
            <Stat
              label={t('reports.upiDigitalCollections')}
              value={formatMoney(report.upiDigitalCollections)}
              hint={t('reports.refundsHint', { amount: formatMoney(report.totalRefunds) })}
              icon={<Smartphone className="size-5" />}
            />
            <Stat
              label={t('reports.codCollectedCancelled')}
              value={formatMoney(report.codCollected)}
              hint={t('reports.pendingCancelledHint', {
                pending: formatMoney(report.codPendingSettlement),
                cancelled: report.cancelledOrders,
              })}
              icon={<Truck className="size-5" />}
              tone={report.cancelledOrders > 0 ? 'warning' : 'neutral'}
            />
          </div>

          {/* Sales Trend & Payment Distribution Charts */}
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <CardTitle className="text-base">{t('reports.dailyTrendTitle')}</CardTitle>
                {report.highestSalesDay && (
                  <Badge variant="success">
                    {t('reports.peakDay', {
                      date: fmtDate(report.highestSalesDay.date),
                      amount: formatMoney(report.highestSalesDay.totalSales),
                    })}
                  </Badge>
                )}
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={report.dailyTrend}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                    <XAxis dataKey="date" tickFormatter={(d) => String(d).slice(5)} fontSize={11} />
                    <YAxis fontSize={11} />
                    <Tooltip
                      formatter={(val: unknown) => formatMoney(Number(val ?? 0))}
                      labelFormatter={(lbl) => fmtDate(String(lbl))}
                    />
                    <Bar
                      dataKey="posSales"
                      name={t('reports.shopPosSeries')}
                      stackId="a"
                      fill="#2F6B45"
                      radius={[0, 0, 0, 0]}
                    />
                    <Bar
                      dataKey="onlineSales"
                      name={t('reports.onlineSeries')}
                      stackId="a"
                      fill="#D97706"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">{t('reports.paymentBreakdownTitle')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="h-44">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={report.paymentBreakdown.map((p) => ({
                        ...p,
                        label: translatePaymentChannelLabel(p.label, t),
                      }))}
                      layout="vertical"
                    >
                      <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                      <XAxis type="number" fontSize={11} />
                      <YAxis type="category" dataKey="label" width={120} fontSize={11} />
                      <Tooltip formatter={(val: unknown) => formatMoney(Number(val ?? 0))} />
                      <Bar
                        dataKey="amount"
                        name={t('reports.collectedSeries')}
                        fill="#2F6B45"
                        radius={[0, 4, 4, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="divide-y rounded-xl border text-xs">
                  {report.paymentBreakdown.map((p) => (
                    <div key={p.channel} className="flex items-center justify-between px-3 py-2">
                      <span>
                        {translatePaymentChannelLabel(p.label, t)}{' '}
                        <span className="text-muted-foreground">({p.count})</span>
                      </span>
                      <MoneyDisplay value={p.amount} className="font-semibold" />
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Order Analytics + Inventory & Purchase Spend */}
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{t('reports.onlineOrderBreakdown')}</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                <div className="rounded-xl border p-3">
                  <p className="text-muted-foreground text-xs">{t('overview.delivered')}</p>
                  <p className="font-display text-xl font-bold text-primary">
                    {report.deliveredOrders}
                  </p>
                </div>
                <div className="rounded-xl border p-3">
                  <p className="text-muted-foreground text-xs">{t('reports.pending')}</p>
                  <p className="font-display text-xl font-bold">{report.pendingOrders}</p>
                </div>
                <div className="rounded-xl border p-3">
                  <p className="text-muted-foreground text-xs">{t('overview.cancelled')}</p>
                  <p className="font-display text-xl font-bold text-destructive">
                    {report.cancelledOrders}
                  </p>
                </div>
                <div className="rounded-xl border p-3">
                  <p className="text-muted-foreground text-xs">{t('reports.refunds')}</p>
                  <p className="font-display text-xl font-bold">
                    {formatMoney(report.totalRefunds)}
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Package className="text-primary size-4" aria-hidden />
                  {t('reports.inventoryPurchaseSpend')}
                </CardTitle>
                <Button asChild size="sm" variant="outline" className="h-7 rounded-full text-xs">
                  <Link to="/staff/stock">{t('reports.viewStock')}</Link>
                </Button>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-xl border p-3">
                    <p className="text-muted-foreground text-xs">{t('reports.purchaseSpend')}</p>
                    <p className="font-display text-lg font-bold">
                      {formatMoney(report.purchaseSpend)}
                    </p>
                  </div>
                  <div className="rounded-xl border p-3">
                    <p className="text-muted-foreground text-xs">{t('overview.alertLowStock')}</p>
                    <p className="font-display text-lg font-bold text-turmeric-foreground">
                      {report.lowStockCount}
                    </p>
                  </div>
                  <div className="rounded-xl border p-3">
                    <p className="text-muted-foreground text-xs">
                      {t('overview.alertOutOfStock')}
                    </p>
                    <p className="font-display text-lg font-bold text-destructive">
                      {report.outOfStockCount}
                    </p>
                  </div>
                </div>
                <p className="text-muted-foreground text-xs">
                  {t('reports.purchaseSpendNote', { count: report.totalActiveProducts })}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Loyalty & Rewards Summary */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t('reports.loyaltyOverview')}</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              <div className="rounded-xl border p-3">
                <p className="text-muted-foreground text-xs">{t('reports.pointsIssued')}</p>
                <p className="font-display text-xl font-bold text-primary">
                  {report.loyaltyPointsIssued ?? 0}
                </p>
              </div>
              <div className="rounded-xl border p-3">
                <p className="text-muted-foreground text-xs">{t('reports.pointsRedeemed')}</p>
                <p className="font-display text-xl font-bold">
                  {report.loyaltyPointsRedeemed ?? 0}
                </p>
              </div>
              <div className="rounded-xl border p-3">
                <p className="text-muted-foreground text-xs">
                  {t('reports.outstandingLiability')}
                </p>
                <p className="font-display text-xl font-bold">
                  {t('reports.ptsUnit', { count: report.loyaltyOutstandingLiability ?? 0 })}
                </p>
              </div>
              <div className="rounded-xl border p-3">
                <p className="text-muted-foreground text-xs">{t('reports.redemptionOrders')}</p>
                <p className="font-display text-xl font-bold">
                  {report.loyaltyRedemptionOrders ?? 0}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Product Analytics */}
          <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <CardTitle className="text-base">{t('reports.topSellingProducts')}</CardTitle>
                {report.bestSellingProduct && (
                  <Badge variant="success">
                    {t('reports.bestProduct', { name: report.bestSellingProduct.name })}
                  </Badge>
                )}
              </CardHeader>
              <CardContent>
                {report.topProducts.length === 0 ? (
                  <p className="text-muted-foreground text-sm">{t('reports.noProductSales')}</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[420px] text-left text-sm">
                      <thead className="bg-muted/50 text-xs uppercase">
                        <tr>
                          <th className="px-3 py-2">{t('reports.colProduct')}</th>
                          <th className="px-3 py-2 text-right">{t('reports.colQtySold')}</th>
                          <th className="px-3 py-2 text-right">{t('reports.colRevenue')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {report.topProducts.slice(0, 15).map((p) => (
                          <tr key={p.vegetableId}>
                            <td className="px-3 py-2 font-medium">{p.name}</td>
                            <td className="px-3 py-2 text-right">{formatQty(p.quantity)}</td>
                            <td className="px-3 py-2 text-right">
                              <MoneyDisplay value={p.revenue} className="font-semibold" />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  {t('reports.zeroSaleProducts', { count: report.zeroSaleProducts.length })}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {report.zeroSaleProducts.length === 0 ? (
                  <p className="text-muted-foreground text-sm">{t('reports.allSoldNote')}</p>
                ) : (
                  <ul className="max-h-72 divide-y overflow-y-auto text-sm">
                    {report.zeroSaleProducts.map((z) => (
                      <li key={z.vegetableId} className="flex items-center justify-between py-2">
                        <span className="truncate font-medium">{z.name}</span>
                        <span className="text-muted-foreground text-xs">
                          {t('overview.stockLabel')}: {formatQty(z.currentStock)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  )
}
