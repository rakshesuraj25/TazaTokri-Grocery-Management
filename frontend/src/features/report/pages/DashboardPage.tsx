import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Banknote,
  Calculator,
  ClipboardList,
  Package,
  Plus,
  RefreshCw,
  ShoppingBag,
  TrendingUp,
  Truck,
  Users,
  Warehouse,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { PageHeader } from '@/components/PageHeader'
import { Stat } from '@/components/Stat'
import { StatGridSkeleton } from '@/components/Skeletons'
import { toApiError } from '@/lib/api'
import { fmtDate } from '@/lib/dates'
import { translateUnit } from '@/lib/i18nFormatters'
import { formatMoney, formatQty } from '@/lib/money'
import { useBusinessOverview, type InventoryAlertItem } from '../overviewApi'

function alertBadgeVariant(
  alertType: InventoryAlertItem['alertType'],
): 'destructive' | 'default' | 'secondary' {
  if (alertType === 'OUT_OF_STOCK' || alertType === 'CRITICAL_RISK') return 'destructive'
  if (alertType === 'HIGH_RISK') return 'default'
  return 'secondary'
}

export default function DashboardPage() {
  const { t } = useTranslation()
  const overview = useBusinessOverview()
  const data = overview.data

  const alertLabel = (alertType: InventoryAlertItem['alertType']): string => {
    switch (alertType) {
      case 'OUT_OF_STOCK':
        return t('overview.alertOutOfStock')
      case 'CRITICAL_RISK':
        return t('overview.alertCriticalRisk')
      case 'HIGH_RISK':
        return t('overview.alertHighRisk')
      case 'LOW_STOCK':
        return t('overview.alertLowStock')
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-3.5 py-4 sm:px-6 sm:py-6">
      <PageHeader
        title={t('overview.title')}
        serif
        breadcrumbs={[
          { label: t('overview.ownerBreadcrumb') },
          { label: t('overview.title') },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {data?.kpis.date && (
              <Badge variant="outline" className="rounded-full px-3 py-1 text-xs">
                {t('overview.todayBadge', { date: fmtDate(data.kpis.date) })}
              </Badge>
            )}
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="rounded-full"
              onClick={() => void overview.refetch()}
              disabled={overview.isFetching}
            >
              <RefreshCw className={`size-4 ${overview.isFetching ? 'animate-spin' : ''}`} />
              {t('common.refresh')}
            </Button>
          </div>
        }
      />

      {overview.isLoading ? (
        <div className="space-y-4">
          <StatGridSkeleton count={6} />
          <Card className="rounded-3xl p-6 text-center text-sm text-muted-foreground">
            {t('overview.loading')}
          </Card>
        </div>
      ) : overview.isError || !data ? (
        <ErrorState
          message={overview.error ? toApiError(overview.error).message : t('overview.loadFailed')}
          onRetry={() => void overview.refetch()}
        />
      ) : (
        <>
          {/* 1. Primary KPI Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <Card className="border-border rounded-2xl border p-4 shadow-[var(--shadow-card)]">
              <p className="text-muted-foreground truncate text-xs font-medium tracking-wide uppercase">
                {t('overview.todaysSales')}
              </p>
              <p className="font-display money-num text-foreground mt-1 text-2xl leading-none font-extrabold">
                {formatMoney(data.kpis.todaySales)}
              </p>
              <div className="mt-1.5 flex items-center gap-1 text-xs">
                {data.kpis.salesChangePercent !== null ? (
                  Number(data.kpis.salesChangeAmount) >= 0 ? (
                    <span className="text-primary inline-flex items-center font-semibold">
                      <ArrowUpRight className="size-3.5" />+{data.kpis.salesChangePercent}%{' '}
                      {t('overview.vsYesterday')}
                    </span>
                  ) : (
                    <span className="text-tomato inline-flex items-center font-semibold">
                      <ArrowDownRight className="size-3.5" />
                      {data.kpis.salesChangePercent}% {t('overview.vsYesterday')}
                    </span>
                  )
                ) : (
                  <span className="text-muted-foreground">
                    {t('overview.yesterdayAmount', {
                      amount: formatMoney(data.kpis.yesterdaySales),
                    })}
                  </span>
                )}
              </div>
            </Card>
            <Stat label={t('overview.todaysOrders')} value={data.kpis.todayOrders} />
            <Stat
              label={t('overview.pendingOrders')}
              value={data.kpis.pendingOrders}
              tone={data.kpis.pendingOrders > 0 ? 'warning' : undefined}
            />
            <Stat
              label={t('overview.completedOrders')}
              value={data.kpis.completedOrders}
              tone="positive"
            />
            <Stat
              label={t('overview.cancelledOrders')}
              value={data.kpis.cancelledOrders}
              tone={data.kpis.cancelledOrders > 0 ? 'danger' : undefined}
            />
            <Stat
              label={t('overview.avgOrderValue')}
              value={formatMoney(data.kpis.averageOrderValue)}
            />
          </div>

          {/* 2. Quick Actions */}
          <Card className="border-border rounded-2xl border p-4 shadow-[var(--shadow-card)]">
            <h2 className="mb-3 text-sm font-bold">{t('overview.quickActions')}</h2>
            <div className="flex flex-wrap gap-2">
              <Button asChild size="sm" className="rounded-full">
                <Link to="/staff/catalog/new">
                  <Plus className="size-4" /> {t('overview.addVegetable')}
                </Link>
              </Button>
              <Button asChild size="sm" variant="outline" className="rounded-full">
                <Link to="/staff/purchases/new">
                  <ShoppingBag className="size-4" /> {t('overview.createPurchase')}
                </Link>
              </Button>
              <Button asChild size="sm" variant="outline" className="rounded-full">
                <Link to="/staff/orders">
                  <ClipboardList className="size-4" /> {t('overview.viewOrders')}
                </Link>
              </Button>
              <Button asChild size="sm" variant="outline" className="rounded-full">
                <Link to="/staff/stock">
                  <Warehouse className="size-4" /> {t('overview.manageInventory')}
                </Link>
              </Button>
              <Button asChild size="sm" variant="outline" className="rounded-full">
                <Link to="/staff/cash-closing">
                  <Calculator className="size-4" /> {t('nav.cashClosing')}
                </Link>
              </Button>
              <Button asChild size="sm" variant="outline" className="rounded-full">
                <Link to="/staff/suppliers">
                  <Truck className="size-4" /> {t('nav.suppliers')}
                </Link>
              </Button>
              <Button asChild size="sm" variant="outline" className="rounded-full">
                <Link to="/staff/users">
                  <Users className="size-4" /> {t('overview.customerManagement')}
                </Link>
              </Button>
            </div>
          </Card>

          {/* 3. Order Status Overview & Financial Overview */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card className="border-border rounded-2xl border shadow-[var(--shadow-card)]">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Package className="size-4" /> {t('overview.orderOverviewToday')}
                </CardTitle>
                <Button asChild variant="ghost" size="sm" className="text-xs">
                  <Link to="/staff/orders">{t('overview.manageOrders')}</Link>
                </Button>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {[
                  { key: 'pendingConfirmation', label: t('overview.pendingConfirmation'), count: data.orderStatus.pendingConfirmation },
                  { key: 'confirmed', label: t('overview.confirmed'), count: data.orderStatus.confirmed },
                  { key: 'preparing', label: t('overview.preparing'), count: data.orderStatus.preparing },
                  { key: 'outForDelivery', label: t('overview.outForDelivery'), count: data.orderStatus.outForDelivery },
                  { key: 'delivered', label: t('overview.delivered'), count: data.orderStatus.delivered },
                  { key: 'cancelled', label: t('overview.cancelled'), count: data.orderStatus.cancelled },
                ].map((s) => (
                  <Link
                    key={s.key}
                    to="/staff/orders"
                    className="hover:bg-muted/60 rounded-2xl border p-3 transition-colors"
                  >
                    <span className="text-muted-foreground block text-xs">{s.label}</span>
                    <span className="font-display text-lg font-bold">{s.count}</span>
                  </Link>
                ))}
              </CardContent>
            </Card>

            <Card className="rounded-3xl border">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Banknote className="size-4" /> {t('overview.financialOverview')}
                </CardTitle>
                <Button asChild variant="ghost" size="sm" className="text-xs">
                  <Link to="/staff/cash-closing">{t('nav.cashClosing')}</Link>
                </Button>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                <div className="rounded-2xl border p-3">
                  <span className="text-muted-foreground block text-xs">
                    {t('overview.todaysCashSales')}
                  </span>
                  <span className="font-display text-base font-bold">
                    {formatMoney(data.financials.todayCashSales)}
                  </span>
                </div>
                <div className="rounded-2xl border p-3">
                  <span className="text-muted-foreground block text-xs">
                    {t('overview.digitalSales')}
                  </span>
                  <span className="font-display text-base font-bold">
                    {formatMoney(data.financials.todayDigitalSales)}
                  </span>
                </div>
                <div className="rounded-2xl border p-3">
                  <span className="text-muted-foreground block text-xs">
                    {t('overview.codCollected')}
                  </span>
                  <span className="font-display text-base font-bold">
                    {formatMoney(data.financials.codCollected)}
                  </span>
                </div>
                <div className="rounded-2xl border p-3">
                  <span className="text-muted-foreground block text-xs">
                    {t('overview.codSettledToShop')}
                  </span>
                  <span className="font-display text-base font-bold text-emerald-700">
                    {formatMoney(data.financials.codSettledToShop)}
                  </span>
                </div>
                <div className="rounded-2xl border p-3">
                  <span className="text-muted-foreground block text-xs">
                    {t('overview.pendingCod')}
                  </span>
                  <span className="font-display text-base font-bold text-amber-700">
                    {formatMoney(data.financials.codPendingSettlement)}
                  </span>
                </div>
                <Link
                  to="/staff/suppliers"
                  className="hover:bg-muted/60 rounded-2xl border p-3 transition-colors"
                >
                  <span className="text-muted-foreground block text-xs">
                    {t('overview.supplierPayable')}
                  </span>
                  <span className="font-display text-base font-bold text-rose-700">
                    {formatMoney(data.financials.supplierOutstandingPayable)}
                  </span>
                </Link>
              </CardContent>
            </Card>
          </div>

          {/* 4. Inventory Alerts & Top-Selling Products */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card className="rounded-3xl border">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <AlertTriangle className="size-4 text-amber-600" /> {t('overview.inventoryAlerts')}
                </CardTitle>
                <Button asChild variant="ghost" size="sm" className="text-xs">
                  <Link to="/staff/inventory-insights">{t('nav.demandInsights')}</Link>
                </Button>
              </CardHeader>
              <CardContent>
                {data.inventoryAlerts.length === 0 ? (
                  <EmptyState
                    title={t('overview.noInventoryAlerts')}
                    description={t('overview.healthyStockDesc')}
                  />
                ) : (
                  <div className="space-y-2">
                    {data.inventoryAlerts.map((alert) => (
                      <div
                        key={alert.vegetableId}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border p-3 text-xs"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold">{alert.name}</span>
                            <Badge variant={alertBadgeVariant(alert.alertType)}>
                              {alertLabel(alert.alertType)}
                            </Badge>
                          </div>
                          <p className="text-muted-foreground mt-0.5">
                            {t('overview.stockLabel')}: {formatQty(alert.currentStock)}{' '}
                            {translateUnit(alert.unit, t)}
                            {alert.daysRemaining !== null
                              ? ` · ${t('overview.daysLeft', { days: alert.daysRemaining })}`
                              : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button asChild size="sm" variant="outline" className="h-7 rounded-full text-xs">
                            <Link to="/staff/purchases/new">{t('overview.purchaseBtn')}</Link>
                          </Button>
                          <Button asChild size="sm" variant="ghost" className="h-7 rounded-full text-xs">
                            <Link to="/staff/stock">{t('overview.stockBtn')}</Link>
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="rounded-3xl border">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <TrendingUp className="size-4 text-emerald-700" /> {t('overview.topSellingToday')}
                </CardTitle>
                <Button asChild variant="ghost" size="sm" className="text-xs">
                  <Link to="/staff/reports">{t('overview.fullReports')}</Link>
                </Button>
              </CardHeader>
              <CardContent>
                {data.topSellingToday.length === 0 ? (
                  <EmptyState
                    title={t('overview.noSalesToday')}
                    description={t('overview.topSellingEmptyDesc')}
                  />
                ) : (
                  <div className="space-y-2">
                    {data.topSellingToday.map((item, idx) => (
                      <div
                        key={item.vegetableId}
                        className="flex items-center justify-between rounded-2xl border p-3 text-xs"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="bg-muted flex size-6 items-center justify-center rounded-full font-bold">
                            {idx + 1}
                          </span>
                          <div>
                            <span className="font-bold">{item.name}</span>
                            <p className="text-muted-foreground">
                              {t('overview.qtySold', {
                                qty: formatQty(item.quantitySold),
                                unit: translateUnit(item.unit, t),
                              })}
                            </p>
                          </div>
                        </div>
                        <span className="font-semibold">{formatMoney(item.revenue)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* 5. Recent Activity */}
          <Card className="rounded-3xl border">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">{t('overview.recentActivity')}</CardTitle>
            </CardHeader>
            <CardContent>
              {data.recentActivity.length === 0 ? (
                <EmptyState
                  title={t('overview.noRecentActivity')}
                  description={t('overview.recentActivityEmptyDesc')}
                />
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {data.recentActivity.map((act, i) => (
                    <Link
                      key={`${act.type}-${i}`}
                      to={act.link}
                      className="hover:bg-muted/60 flex items-center justify-between rounded-2xl border p-3 text-xs transition-colors"
                    >
                      <div>
                        <span className="font-bold">{act.title}</span>
                        <p className="text-muted-foreground">{act.subtitle}</p>
                      </div>
                      {act.amount !== null && (
                        <span className="font-semibold">{formatMoney(act.amount)}</span>
                      )}
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
