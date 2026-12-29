import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  AlertTriangle,
  Calculator,
  ChevronDown,
  ClipboardList,
  History,
  Mic,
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
import { Card } from '@/components/ui/card'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { PageShell } from '@/components/layout/PageShell'
import { Panel, Tile } from '@/components/Panel'
import { StatGridSkeleton } from '@/components/Skeletons'
import { toApiError } from '@/lib/api'
import { GreetingBand } from '@/features/auth/components/Greeting'
import { fmtDate } from '@/lib/dates'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { translateUnit, formatDays } from '@/lib/i18nFormatters'
import { formatMoney, formatQty } from '@/lib/money'
import { cn } from '@/lib/utils'
import { DayPlan } from '../components/DayPlan'
import { DashboardGlance, NeedsAttentionPanel } from '../components/DashboardGlance'
import { DaySummaryCard } from '../components/DaySummaryCard'
import { MorningMessageCard } from '../components/MorningMessageCard'
import { MoneyReceivedPanel } from '../components/MoneyReceivedPanel'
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
  // On a phone the numbers for later stay folded, so the day fits on two screens.
  const isWide = useMediaQuery('(min-width: 768px)')
  const [isOpen, setIsOpen] = useState(false)
  const showsAll = isWide || isOpen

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
    <PageShell>
      <GreetingBand
        title={t('overview.title')}
        actions={
          <>
            {data?.kpis.date && (
              <Badge variant="outline" className="bg-card px-3 py-1">
                {t('overview.todayBadge', { date: fmtDate(data.kpis.date) })}
              </Badge>
            )}
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void overview.refetch()}
              disabled={overview.isFetching}
            >
              <RefreshCw className={cn(overview.isFetching && 'animate-spin')} aria-hidden />
              {t('common.refresh')}
            </Button>
          </>
        }
      />

      {overview.isLoading ? (
        <div className="space-y-4">
          <StatGridSkeleton count={4} />
          <Card className="text-muted-foreground p-6 text-center text-sm">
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
          <DayPlan data={data} />
          <DashboardGlance data={data} />
          <QuickActions />
          <MorningMessageCard />

          <div className={THREE_ACROSS}>
            <NeedsAttentionPanel data={data} />
            <DaySummaryCard />
          </div>

          {!showsAll && (
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="w-full"
              onClick={() => setIsOpen(true)}
              data-testid="dashboard-all"
            >
              {t('overview.showAll')}
              <ChevronDown aria-hidden />
            </Button>
          )}

          <div className={cn(THREE_ACROSS, !showsAll && 'hidden')}>
            <MoneyReceivedPanel data={data} />
            <Panel
              title={t('overview.orderOverviewToday')}
              icon={<Package className="text-primary" aria-hidden />}
              action={<PanelLink to="/staff/orders">{t('overview.manageOrders')}</PanelLink>}
            >
              <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
                <Fact label={t('overview.todaysOrders')} value={data.kpis.todayOrders} />
                <Fact
                  label={t('overview.avgOrderValue')}
                  value={formatMoney(data.kpis.averageOrderValue)}
                />
              </dl>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {(
                  [
                    ['pendingConfirmation', 'warning'],
                    ['confirmed', 'neutral'],
                    ['preparing', 'neutral'],
                    ['outForDelivery', 'neutral'],
                    ['delivered', 'positive'],
                    ['cancelled', 'danger'],
                  ] as const
                ).map(([key, tone]) => (
                  <Tile
                    key={key}
                    to="/staff/orders"
                    label={t(`overview.${key}`)}
                    value={data.orderStatus[key]}
                    tone={data.orderStatus[key] > 0 ? tone : 'neutral'}
                  />
                ))}
              </div>
            </Panel>
            <Panel
              title={t('overview.financialOverview')}
              icon={<Calculator className="text-primary" aria-hidden />}
              action={<PanelLink to="/staff/cash-closing">{t('nav.cashClosing')}</PanelLink>}
            >
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                <Tile
                  label={t('overview.todaysCashSales')}
                  value={formatMoney(data.financials.todayCashSales)}
                />
                <Tile
                  label={t('overview.digitalSales')}
                  value={formatMoney(data.financials.todayDigitalSales)}
                />
                <Tile
                  label={t('overview.codCollected')}
                  value={formatMoney(data.financials.codCollected)}
                />
                <Tile
                  label={t('overview.codSettledToShop')}
                  value={formatMoney(data.financials.codSettledToShop)}
                  tone="positive"
                />
                <Tile
                  to="/staff/riders"
                  label={t('overview.pendingCod')}
                  value={formatMoney(data.financials.codPendingSettlement)}
                  tone="warning"
                />
                <Tile
                  to="/staff/suppliers"
                  label={t('overview.supplierPayable')}
                  value={formatMoney(data.financials.supplierOutstandingPayable)}
                  tone="danger"
                />
              </div>
            </Panel>
          </div>

          <div className={cn(THREE_ACROSS, !showsAll && 'hidden')}>
            <Panel
              title={t('overview.inventoryAlerts')}
              icon={<AlertTriangle className="text-tomato" aria-hidden />}
              action={
                <PanelLink to="/staff/inventory-insights">{t('nav.demandInsights')}</PanelLink>
              }
            >
              {data.inventoryAlerts.length === 0 ? (
                <EmptyState
                  compact
                  title={t('overview.noInventoryAlerts')}
                  description={t('overview.healthyStockDesc')}
                />
              ) : (
                <ul className="divide-border -my-2 divide-y">
                  {data.inventoryAlerts.map((alert) => (
                    <li
                      key={alert.vegetableId}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-2 font-semibold">
                          {alert.name}
                          <Badge variant={alertBadgeVariant(alert.alertType)}>
                            {alertLabel(alert.alertType)}
                          </Badge>
                        </p>
                        <p className="text-muted-foreground mt-0.5 text-xs">
                          {t('overview.stockLabel')}: {formatQty(alert.currentStock)}{' '}
                          {translateUnit(alert.unit, t)}
                          {alert.daysRemaining !== null
                            ? ` · ${t('overview.daysLeft', { days: formatDays(alert.daysRemaining) })}`
                            : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button asChild size="sm" variant="outline">
                          <Link to="/staff/purchases/new">{t('overview.purchaseBtn')}</Link>
                        </Button>
                        <Button asChild size="sm" variant="ghost">
                          <Link to="/staff/stock">{t('overview.stockBtn')}</Link>
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel
              title={t('overview.topSellingToday')}
              icon={<TrendingUp className="text-primary" aria-hidden />}
              action={<PanelLink to="/staff/reports">{t('overview.fullReports')}</PanelLink>}
            >
              {data.topSellingToday.length === 0 ? (
                <EmptyState
                  compact
                  title={t('overview.noSalesToday')}
                  description={t('overview.topSellingEmptyDesc')}
                />
              ) : (
                <ol className="divide-border -my-2 divide-y">
                  {data.topSellingToday.map((item, index) => (
                    <li key={item.vegetableId} className="flex items-center gap-3 py-2.5 text-sm">
                      <span className="bg-sage text-primary flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold">
                        {index + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold break-words">{item.name}</p>
                        <p className="text-muted-foreground text-xs">
                          {t('overview.qtySold', {
                            qty: formatQty(item.quantitySold),
                            unit: translateUnit(item.unit, t),
                          })}
                        </p>
                      </div>
                      <span className="money-num font-semibold">{formatMoney(item.revenue)}</span>
                    </li>
                  ))}
                </ol>
              )}
            </Panel>

            <Panel
              title={t('overview.recentActivity')}
              icon={<History className="text-primary" aria-hidden />}
            >
              {data.recentActivity.length === 0 ? (
                <EmptyState
                  compact
                  title={t('overview.noRecentActivity')}
                  description={t('overview.recentActivityEmptyDesc')}
                />
              ) : (
                <ul className="divide-border -my-2 divide-y">
                  {data.recentActivity.map((act, i) => (
                    <li key={`${act.type}-${i}`}>
                      <Link
                        to={act.link}
                        className="hover:bg-secondary -mx-2 flex min-h-11 items-center justify-between gap-3 rounded-lg px-2 py-2 text-sm transition-colors"
                      >
                        <span className="min-w-0">
                          <span className="block font-semibold break-words">{act.title}</span>
                          <span className="text-muted-foreground block text-xs break-words">
                            {act.subtitle}
                          </span>
                        </span>
                        {act.amount !== null && (
                          <span className="money-num shrink-0 font-semibold">
                            {formatMoney(act.amount)}
                          </span>
                        )}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
        </>
      )}
    </PageShell>
  )
}

/** Three panels in a row on a big PC, two on a laptop with the third below them, one on a phone. */
const THREE_ACROSS =
  'grid grid-cols-1 gap-4 lg:grid-cols-2 2xl:grid-cols-3 lg:max-2xl:[&>*:nth-child(3)]:col-span-2 lg:[&>*:only-child]:col-span-full'

function Fact({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-baseline gap-1.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="money-num font-bold">{value}</dd>
    </div>
  )
}

function PanelLink({ to, children }: { to: string; children: string }) {
  return (
    <Button asChild variant="ghost" size="sm" className="-my-1 -mr-2">
      <Link to={to}>{children}</Link>
    </Button>
  )
}

function QuickActions() {
  const { t } = useTranslation()
  const actions = [
    { to: '/staff/quick-entry', icon: Mic, label: t('quickEntry.title') },
    { to: '/staff/catalog/new', icon: Plus, label: t('overview.addVegetable') },
    { to: '/staff/purchases/new', icon: ShoppingBag, label: t('overview.createPurchase') },
    { to: '/staff/orders', icon: ClipboardList, label: t('overview.viewOrders') },
    { to: '/staff/stock', icon: Warehouse, label: t('overview.manageInventory') },
    { to: '/staff/cash-closing', icon: Calculator, label: t('nav.cashClosing') },
    { to: '/staff/suppliers', icon: Truck, label: t('nav.suppliers') },
    { to: '/staff/users', icon: Users, label: t('overview.customerManagement') },
  ]
  return (
    <section
      aria-labelledby="quick-actions"
      className="no-scrollbar -mx-3 flex items-center gap-2 overflow-x-auto px-3 sm:mx-0 sm:flex-wrap sm:px-0"
    >
      <h2 id="quick-actions" className="text-muted-foreground shrink-0 pr-1 text-sm font-semibold">
        {t('overview.quickActions')}
      </h2>
      {actions.map(({ to, icon: Icon, label }) => (
        <Button
          key={to}
          asChild
          size="sm"
          variant="outline"
          className="shrink-0 pointer-coarse:h-11"
        >
          <Link to={to}>
            <Icon aria-hidden />
            {label}
          </Link>
        </Button>
      ))}
    </section>
  )
}
