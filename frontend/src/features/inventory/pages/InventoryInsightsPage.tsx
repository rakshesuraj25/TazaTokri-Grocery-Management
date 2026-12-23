import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Minus,
  Search,
  ShoppingBag,
  TrendingUp,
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
import { PageHeader } from '@/components/PageHeader'
import { Stat } from '@/components/Stat'
import { toApiError } from '@/lib/api'
import { formatMoney, formatQty } from '@/lib/money'
import { formatDays, formatQtyWithUnit, translateUnit } from '@/lib/i18nFormatters'
import {
  useInventoryInsights,
  type DemandCategory,
  type PlanningHorizon,
  type ProductDemandInsight,
  type PurchaseAction,
  type SalesTrend,
  type StockoutRisk,
} from '../insightsApi'

type RiskFilter = 'ALL' | StockoutRisk
type TrendFilter = 'ALL' | SalesTrend
type SortKey = 'RISK_ASC' | 'SUGGESTED_DESC' | 'SOLD_DESC' | 'STOCK_ASC' | 'NAME_ASC'

const RISK_ORDER: Record<StockoutRisk, number> = {
  CRITICAL: 0,
  HIGH: 1,
  LOW: 2,
  NO_DATA: 3,
}

function riskBadgeVariant(risk: StockoutRisk): 'destructive' | 'secondary' | 'outline' | 'default' {
  if (risk === 'CRITICAL') return 'destructive'
  if (risk === 'HIGH') return 'default'
  if (risk === 'LOW') return 'secondary'
  return 'outline'
}

function TrendBadge({ trend }: { trend: SalesTrend }) {
  const { t } = useTranslation()
  if (trend === 'INCREASING') {
    return (
      <Badge variant="default" className="gap-1 bg-emerald-600 text-white">
        <ArrowUpRight className="size-3" /> {t('insights.increasing')}
      </Badge>
    )
  }
  if (trend === 'DECREASING') {
    return (
      <Badge variant="destructive" className="gap-1">
        <ArrowDownRight className="size-3" /> {t('insights.decreasing')}
      </Badge>
    )
  }
  if (trend === 'STABLE') {
    return (
      <Badge variant="secondary" className="gap-1">
        <Minus className="size-3" /> {t('insights.steady')}
      </Badge>
    )
  }
  return <Badge variant="outline">{t('insights.noSalesData')}</Badge>
}

export default function InventoryInsightsPage() {
  const { t } = useTranslation()
  const [horizon, setHorizon] = useState<PlanningHorizon>(7)
  const [search, setSearch] = useState('')
  const [riskFilter, setRiskFilter] = useState<RiskFilter>('ALL')
  const [trendFilter, setTrendFilter] = useState<TrendFilter>('ALL')
  const [sortBy, setSortBy] = useState<SortKey>('RISK_ASC')
  const [expandedId, setExpandedId] = useState<number | null>(null)
  const [adjustedQty, setAdjustedQty] = useState<Record<number, string>>({})

  const query = useInventoryInsights(horizon)
  const data = query.data

  const riskLabel = (risk: StockoutRisk): string => {
    if (risk === 'CRITICAL') return t('insights.riskCritical')
    if (risk === 'HIGH') return t('overview.alertLowStock')
    if (risk === 'LOW') return t('insights.riskHealthy')
    return t('insights.noSalesData')
  }

  const purchaseActionBadge = (action?: PurchaseAction) => {
    if (action === 'BUY_TODAY') {
      return <Badge variant="destructive">{t('insights.actionBuyToday')}</Badge>
    }
    if (action === 'PURCHASE_SOON') {
      return <Badge variant="default">{t('insights.actionPurchaseSoon')}</Badge>
    }
    if (action === 'REDUCE_PURCHASE') {
      return (
        <Badge variant="outline" className="border-amber-500 text-amber-700">
          {t('insights.actionReducePurchase')}
        </Badge>
      )
    }
    if (action === 'STOCK_SUFFICIENT') {
      return <Badge variant="secondary">{t('insights.actionStockSufficient')}</Badge>
    }
    return <Badge variant="outline">{t('insights.actionNotEnoughData')}</Badge>
  }

  const demandCategoryLabel = (category?: DemandCategory): string | null => {
    if (!category) return null
    if (category === 'SELLING_WELL') return t('insights.catSellingWell')
    if (category === 'INCREASING_DEMAND') return t('insights.increasingDemand')
    if (category === 'DECREASING_DEMAND') return t('insights.decreasingDemand')
    if (category === 'SLOW_MOVING') return t('insights.catSlowMoving')
    if (category === 'NO_SALES_HISTORY') return t('insights.catNoHistory')
    return t('insights.actionNotEnoughData')
  }

  const filteredProducts = useMemo(() => {
    const items = data?.products ?? []
    const q = search.trim().toLowerCase()
    return items
      .filter((p) => {
        if (riskFilter !== 'ALL' && p.stockoutRisk !== riskFilter) return false
        if (trendFilter !== 'ALL' && p.salesTrend !== trendFilter) return false
        if (!q) return true
        return p.name.toLowerCase().includes(q) || p.unit.toLowerCase().includes(q)
      })
      .sort((a, b) => {
        if (sortBy === 'RISK_ASC') {
          const r = RISK_ORDER[a.stockoutRisk] - RISK_ORDER[b.stockoutRisk]
          if (r !== 0) return r
          return Number(b.suggestedPurchaseQty) - Number(a.suggestedPurchaseQty)
        }
        if (sortBy === 'SUGGESTED_DESC') {
          return Number(b.suggestedPurchaseQty) - Number(a.suggestedPurchaseQty)
        }
        if (sortBy === 'SOLD_DESC') {
          return Number(b.totalQtySold30d) - Number(a.totalQtySold30d)
        }
        if (sortBy === 'STOCK_ASC') {
          return Number(a.currentStock) - Number(b.currentStock)
        }
        return a.name.localeCompare(b.name)
      })
  }, [data, search, riskFilter, trendFilter, sortBy])

  const unitSummaryText = useMemo(() => {
    if (!data?.totalInventoryByUnit) return '—'
    const entries = Object.entries(data.totalInventoryByUnit)
    if (entries.length === 0) return '0'
    return entries.map(([unit, qty]) => formatQtyWithUnit(qty, unit, t)).join(' · ')
  }, [data, t])

  const chartData = useMemo(() => {
    return (data?.bestSelling ?? []).map((item) => ({
      name: item.name,
      sold30d: Number(item.totalQtySold30d),
      stock: Number(item.currentStock),
    }))
  }, [data])

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-5">
      <PageHeader
        title={t('insights.title')}
        breadcrumbs={[
          { label: t('insights.inventoryBreadcrumb') },
          { label: t('nav.demandInsights') },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div
              className="bg-muted inline-flex rounded-full p-1"
              role="group"
              aria-label={t('insights.planningHorizon')}
            >
              {([3, 7, 14] as PlanningHorizon[]).map((days) => (
                <Button
                  key={days}
                  type="button"
                  size="sm"
                  variant={horizon === days ? 'default' : 'ghost'}
                  className="rounded-full text-xs"
                  onClick={() => setHorizon(days)}
                >
                  {t('insights.daysLabel', { days })}
                </Button>
              ))}
            </div>
            <Button asChild size="sm" variant="outline" className="">
              <Link to="/staff/purchases/new">
                <ShoppingBag className="size-4" /> {t('insights.newPurchase')}
              </Link>
            </Button>
          </div>
        }
      />

      {query.isLoading ? (
        <Card className="rounded-3xl p-6 text-center text-sm text-muted-foreground">
          {t('insights.loading')}
        </Card>
      ) : query.isError ? (
        <ErrorState
          message={toApiError(query.error).message}
          onRetry={() => void query.refetch()}
        />
      ) : !data || data.products.length === 0 ? (
        <EmptyState
          title={t('insights.noActiveTitle')}
          description={t('insights.noActiveDesc')}
        />
      ) : (
        <>
          {/* Summary KPI Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
            <Stat
              label={t('insights.activelySelling')}
              value={data.activelySellingCount}
              hint={t('insights.ofActive', { count: data.totalActiveProducts })}
            />
            <Stat
              label={t('insights.atRiskStockout')}
              value={data.atRiskCount}
              hint={t('insights.riskBreakdownHint', {
                critical: data.criticalRiskCount,
                high: data.highRiskCount,
              })}
              tone={data.criticalRiskCount > 0 ? 'danger' : undefined}
            />
            <Stat
              label={t('insights.slowMovingFalling')}
              value={data.lowDemandCount}
              hint={
                data.noSalesHistoryCount !== undefined
                  ? t('insights.noSalesDataCount', { count: data.noSalesHistoryCount })
                  : undefined
              }
            />
            <Stat label={t('insights.availableInventory')} value={unitSummaryText} />
            <Stat
              label={t('insights.estInventoryValue')}
              value={
                data.estimatedInventoryValue !== null
                  ? formatMoney(data.estimatedInventoryValue)
                  : t('insights.na')
              }
              hint={
                data.valuedProductsCount > 0
                  ? t('insights.valuedHint', {
                      valued: data.valuedProductsCount,
                      uncosted: data.uncostedProductsCount,
                    })
                  : t('insights.noCostData')
              }
            />
          </div>

          {/* Sales Trend & Best-Selling Insights */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card className="rounded-3xl border">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <TrendingUp className="size-4" /> {t('insights.bestSelling30d')}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {chartData.length === 0 ? (
                  <p className="text-muted-foreground py-8 text-center text-sm">
                    {t('insights.noSales30d')}
                  </p>
                ) : (
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                        <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                        <YAxis tick={{ fontSize: 12 }} />
                        <Tooltip />
                        <Bar
                          dataKey="sold30d"
                          name={t('insights.sold30dSeries')}
                          fill="#15803d"
                          radius={[6, 6, 0, 0]}
                        />
                        <Bar
                          dataKey="stock"
                          name={t('insights.currentStockSeries')}
                          fill="#94a3b8"
                          radius={[6, 6, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Card className="rounded-3xl border p-4">
                <h3 className="mb-2 text-sm font-bold text-emerald-700">
                  {t('insights.increasingDemand')}
                </h3>
                {data.increasingDemand.length === 0 ? (
                  <p className="text-muted-foreground text-xs">{t('insights.noTrendingUp')}</p>
                ) : (
                  <ul className="space-y-1.5 text-xs">
                    {data.increasingDemand.map((p) => (
                      <li key={p.vegetableId} className="flex items-center justify-between">
                        <span className="font-medium">{p.name}</span>
                        <span className="text-emerald-700">
                          {formatQtyWithUnit(p.avgDailyLast7d, p.unit, t, 1)}
                          {t('insights.perDayShort')}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              <Card className="rounded-3xl border p-4">
                <h3 className="mb-2 text-sm font-bold text-rose-700">
                  {t('insights.decreasingDemand')}
                </h3>
                {data.decreasingDemand.length === 0 ? (
                  <p className="text-muted-foreground text-xs">{t('insights.noTrendingDown')}</p>
                ) : (
                  <ul className="space-y-1.5 text-xs">
                    {data.decreasingDemand.map((p) => (
                      <li key={p.vegetableId} className="flex items-center justify-between">
                        <span className="font-medium">{p.name}</span>
                        <span className="text-rose-700">
                          {formatQtyWithUnit(p.avgDailyLast7d, p.unit, t, 1)}
                          {t('insights.perDayShort')}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              <Card className="rounded-3xl border p-4 sm:col-span-2">
                <h3 className="mb-2 text-sm font-bold">{t('insights.slowMovingWastage')}</h3>
                {data.slowMoving.length === 0 &&
                (!data.wastageRiskProducts || data.wastageRiskProducts.length === 0) ? (
                  <p className="text-muted-foreground text-xs">
                    {t('insights.noSlowOrOverstocked')}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {data.slowMoving.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {data.slowMoving.map((p) => (
                          <Badge key={p.vegetableId} variant="outline" className="text-xs">
                            {p.name}:{' '}
                            {t('insights.sold30dBadge', {
                              qty: formatQty(p.totalQtySold30d),
                              unit: translateUnit(p.unit, t),
                            })}
                          </Badge>
                        ))}
                      </div>
                    )}
                    {data.wastageRiskProducts && data.wastageRiskProducts.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-medium text-amber-700">
                          {t('insights.overstockedLabel')}
                        </span>
                        {data.wastageRiskProducts.map((p) => (
                          <Badge
                            key={`waste-${p.vegetableId}`}
                            variant="outline"
                            className="border-amber-500 text-xs text-amber-700"
                          >
                            {p.name} (
                            {p.daysRemaining !== null
                              ? t('insights.daysStock', { days: formatDays(p.daysRemaining) })
                              : t('insights.overstockedBadge')}
                            )
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </Card>
            </div>
          </div>

          {/* Filter & Search Bar */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('insights.searchPlaceholder')}
                className="rounded-full pl-9"
              />
            </div>
            <select
              aria-label={t('insights.filterRiskAria')}
              value={riskFilter}
              onChange={(e) => setRiskFilter(e.target.value as RiskFilter)}
              className="border-input bg-background h-10 rounded-full border px-3 text-xs font-medium"
            >
              <option value="ALL">{t('insights.allStockLevels')}</option>
              <option value="CRITICAL">{t('insights.criticalDays')}</option>
              <option value="HIGH">{t('insights.lowStockDays')}</option>
              <option value="LOW">{t('insights.healthyStock')}</option>
              <option value="NO_DATA">{t('insights.noSalesData')}</option>
            </select>
            <select
              aria-label={t('insights.filterTrendAria')}
              value={trendFilter}
              onChange={(e) => setTrendFilter(e.target.value as TrendFilter)}
              className="border-input bg-background h-10 rounded-full border px-3 text-xs font-medium"
            >
              <option value="ALL">{t('insights.allTrends')}</option>
              <option value="INCREASING">{t('insights.increasing')}</option>
              <option value="STABLE">{t('insights.steady')}</option>
              <option value="DECREASING">{t('insights.decreasing')}</option>
              <option value="NO_DATA">{t('insights.noSalesData')}</option>
            </select>
            <select
              aria-label={t('insights.sortAria')}
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="border-input bg-background h-10 rounded-full border px-3 text-xs font-medium"
            >
              <option value="RISK_ASC">{t('insights.sortRisk')}</option>
              <option value="SUGGESTED_DESC">{t('insights.sortSuggested')}</option>
              <option value="SOLD_DESC">{t('insights.sortSold')}</option>
              <option value="STOCK_ASC">{t('insights.sortStock')}</option>
              <option value="NAME_ASC">{t('insights.sortName')}</option>
            </select>
          </div>

          {/* Product Forecast Table */}
          {filteredProducts.length === 0 ? (
            <EmptyState
              title={t('insights.noMatchTitle')}
              description={t('insights.noMatchDesc')}
            />
          ) : (
            <div className="space-y-2.5">
              {filteredProducts.map((p: ProductDemandInsight) => {
                const isExpanded = expandedId === p.vegetableId
                const suggestedVal =
                  adjustedQty[p.vegetableId] ?? String(p.suggestedPurchaseQty)
                return (
                  <Card key={p.vegetableId} className="rounded-3xl border p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-base font-bold">{p.name}</span>
                          <Badge variant={riskBadgeVariant(p.stockoutRisk)}>
                            {p.stockoutRisk === 'CRITICAL' && (
                              <AlertTriangle className="mr-1 size-3" />
                            )}
                            {riskLabel(p.stockoutRisk)}
                          </Badge>
                          {p.purchaseAction && purchaseActionBadge(p.purchaseAction)}
                          <TrendBadge trend={p.salesTrend} />
                          {p.demandCategory === 'SLOW_MOVING' && (
                            <Badge variant="outline" className="text-xs">
                              {demandCategoryLabel(p.demandCategory)}
                            </Badge>
                          )}
                        </div>
                        <p className="text-muted-foreground text-xs">
                          {t('overview.stockLabel')}:{' '}
                          <strong>
                            {formatQtyWithUnit(p.currentStock, p.unit, t)}
                          </strong>{' '}
                          · {t('insights.sold7d')}{' '}
                          <strong>
                            {formatQtyWithUnit(p.totalQtySold7d, p.unit, t)}
                          </strong>{' '}
                          · {t('insights.sold30d')}{' '}
                          <strong>
                            {formatQtyWithUnit(p.totalQtySold30d, p.unit, t)}
                          </strong>{' '}
                          ({t('insights.ordersCount', { count: p.orderCount30d })}) ·{' '}
                          {t('insights.avgDay')}{' '}
                          <strong>
                            {formatQtyWithUnit(p.avgDailyDemand, p.unit, t, 1)}
                          </strong>{' '}
                          · {t('insights.daysLeftLabel')}{' '}
                          <strong>
                            {p.daysRemaining !== null ? `${formatDays(p.daysRemaining)}d` : t('insights.na')}
                          </strong>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <div className="flex items-center gap-1.5">
                          <label
                            htmlFor={`buy-${p.vegetableId}`}
                            className="text-muted-foreground text-xs font-medium"
                          >
                            {t('insights.buyLabel', { unit: translateUnit(p.unit, t) })}
                          </label>
                          <Input
                            id={`buy-${p.vegetableId}`}
                            type="number"
                            step="0.5"
                            min="0"
                            value={suggestedVal}
                            onChange={(e) =>
                              setAdjustedQty((prev) => ({
                                ...prev,
                                [p.vegetableId]: e.target.value,
                              }))
                            }
                            className="h-8 w-24 text-xs"
                          />
                        </div>
                        <Button asChild size="sm" variant="outline" className="text-xs">
                          <Link to="/staff/purchases/new">{t('overview.purchaseBtn')}</Link>
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          aria-label={t('insights.toggleDetailsAria', { name: p.name })}
                          onClick={() =>
                            setExpandedId(isExpanded ? null : p.vegetableId)
                          }
                        >
                          {isExpanded ? (
                            <ChevronUp className="size-4" />
                          ) : (
                            <ChevronDown className="size-4" />
                          )}
                        </Button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="mt-3 space-y-1.5 border-t pt-3 text-xs">
                        <p className="font-medium text-foreground">
                          {t('insights.recommendation')} {p.recommendationReason}
                        </p>
                        <div className="text-muted-foreground flex flex-wrap gap-4">
                          <span>
                            {t('insights.sevenDayAvg', {
                              qty: formatQty(p.avgDailyLast7d, 1),
                              unit: translateUnit(p.unit, t),
                            })}
                          </span>
                          <span>
                            {t('insights.thirtyDayAvg', {
                              qty: formatQty(p.avgDailyLast30d, 1),
                              unit: translateUnit(p.unit, t),
                            })}
                          </span>
                          <span>
                            {t('insights.forecastDemand', {
                              days: data.planningHorizonDays,
                              qty: formatQty(p.forecastDemand, 1),
                              unit: translateUnit(p.unit, t),
                            })}
                          </span>
                          {p.estimatedStockValue !== null && (
                            <span>
                              {t('insights.estStockValue', {
                                amount: formatMoney(p.estimatedStockValue),
                              })}
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </Card>
                )
              })}
            </div>
          )}
        </>
      )}
    </div>
  )
}
