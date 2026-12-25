import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  Boxes,
  IndianRupee,
  PackageMinus,
  ShoppingBag,
  TrendingDown,
  TrendingUp,
  Trophy,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { BarList } from '@/components/BarList'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { FilterChips, FilterSelect, SearchBox } from '@/components/Filters'
import { CardGrid, PageShell, StickyBar } from '@/components/layout/PageShell'
import { LoadMore } from '@/components/LoadMore'
import { PageHeader } from '@/components/PageHeader'
import { Panel } from '@/components/Panel'
import { ShortList } from '@/components/ShortList'
import { StatGridSkeleton } from '@/components/Skeletons'
import { Stat, StatGrid } from '@/components/Stat'
import { useShowMore } from '@/hooks/useShowMore'
import { useVegetableName } from '@/hooks/useVegetableName'
import { toApiError } from '@/lib/api'
import { formatDaysOfStock, formatQtyWithUnit } from '@/lib/i18nFormatters'
import { formatMoney } from '@/lib/money'
import { DemandCard } from '../components/DemandCard'
import {
  useInventoryInsights,
  type PlanningHorizon,
  type ProductDemandInsight,
  type SalesTrend,
  type StockoutRisk,
} from '../insightsApi'

type RiskFilter = 'ALL' | StockoutRisk
type TrendFilter = 'ALL' | SalesTrend
type SortKey = 'RISK_ASC' | 'SUGGESTED_DESC' | 'SOLD_DESC' | 'STOCK_ASC' | 'NAME_ASC'

const RISK_ORDER: Record<StockoutRisk, number> = { CRITICAL: 0, HIGH: 1, LOW: 2, NO_DATA: 3 }

const SORT: Record<SortKey, (a: ProductDemandInsight, b: ProductDemandInsight) => number> = {
  RISK_ASC: (a, b) =>
    RISK_ORDER[a.stockoutRisk] - RISK_ORDER[b.stockoutRisk] ||
    Number(b.suggestedPurchaseQty) - Number(a.suggestedPurchaseQty),
  SUGGESTED_DESC: (a, b) => Number(b.suggestedPurchaseQty) - Number(a.suggestedPurchaseQty),
  SOLD_DESC: (a, b) => Number(b.totalQtySold30d) - Number(a.totalQtySold30d),
  STOCK_ASC: (a, b) => Number(a.currentStock) - Number(b.currentStock),
  NAME_ASC: (a, b) => a.name.localeCompare(b.name),
}

export default function InventoryInsightsPage() {
  const { t } = useTranslation()
  const { name: vegName } = useVegetableName()
  const [horizon, setHorizon] = useState<PlanningHorizon>(7)
  const [search, setSearch] = useState('')
  const [riskFilter, setRiskFilter] = useState<RiskFilter>('ALL')
  const [trendFilter, setTrendFilter] = useState<TrendFilter>('ALL')
  const [sortBy, setSortBy] = useState<SortKey>('RISK_ASC')
  const [typedQty, setTypedQty] = useState<Record<number, string>>({})

  const query = useInventoryInsights(horizon)
  const data = query.data
  const nameOf = (p: ProductDemandInsight) => vegName({ nameEn: p.name })

  const products = useMemo(() => {
    const words = search.trim().toLowerCase()
    return (data?.products ?? [])
      .filter(
        (p) =>
          (riskFilter === 'ALL' || p.stockoutRisk === riskFilter) &&
          (trendFilter === 'ALL' || p.salesTrend === trendFilter) &&
          (!words ||
            `${p.name} ${vegName({ nameEn: p.name })} ${p.unit}`.toLowerCase().includes(words)),
      )
      .sort(SORT[sortBy])
  }, [data, search, riskFilter, trendFilter, sortBy, vegName])
  const list = useShowMore(products, 24, `${search}|${riskFilter}|${trendFilter}|${sortBy}`)

  const stockByUnit = Object.entries(data?.totalInventoryByUnit ?? {}).map(([unit, qty]) =>
    formatQtyWithUnit(qty, unit, t, 1),
  )
  const overstocked = data?.wastageRiskProducts ?? []

  const trendLine = (p: ProductDemandInsight) => (
    <li key={p.vegetableId} className="flex items-baseline justify-between gap-3 py-1.5">
      <span className="min-w-0 font-medium break-words">{nameOf(p)}</span>
      <span className="money-num shrink-0">
        {t('insights.qtyPerDay', { qty: formatQtyWithUnit(p.avgDailyLast7d, p.unit, t, 1) })}
      </span>
    </li>
  )

  return (
    <PageShell>
      <PageHeader
        title={t('nav.demandInsights')}
        count={data?.products.length || undefined}
        breadcrumbs={[
          { label: t('insights.inventoryBreadcrumb') },
          { label: t('nav.demandInsights') },
        ]}
        actions={
          <>
            <span className="text-muted-foreground text-sm">{t('insights.planFor')}</span>
            <FilterChips
              label={t('insights.planningHorizon')}
              value={String(horizon)}
              onChange={(days) => setHorizon(Number(days) as PlanningHorizon)}
              options={[3, 7, 14].map((days) => ({
                value: String(days),
                label: t('insights.daysLabel', { days }),
              }))}
            />
            <Button asChild size="sm" variant="outline">
              <Link to="/staff/purchases/new">
                <ShoppingBag aria-hidden /> {t('insights.newPurchase')}
              </Link>
            </Button>
          </>
        }
      />

      {query.isLoading ? (
        <div role="status" aria-label={t('insights.loading')} className="space-y-4">
          <StatGridSkeleton count={5} />
          <div className="skeleton h-72 rounded-xl" />
        </div>
      ) : query.isError ? (
        <ErrorState
          message={toApiError(query.error).message}
          onRetry={() => void query.refetch()}
        />
      ) : !data || data.products.length === 0 ? (
        <EmptyState title={t('insights.noActiveTitle')} description={t('insights.noActiveDesc')} />
      ) : (
        <>
          <StatGrid>
            <Stat
              label={t('insights.activelySelling')}
              value={data.activelySellingCount}
              hint={t('insights.ofActive', { count: data.totalActiveProducts })}
              icon={<TrendingUp />}
              tone="positive"
            />
            <Stat
              label={t('insights.atRiskStockout')}
              value={data.atRiskCount}
              hint={t('insights.riskBreakdownHint', {
                critical: data.criticalRiskCount,
                high: data.highRiskCount,
              })}
              icon={<AlertTriangle />}
              tone={data.criticalRiskCount > 0 ? 'danger' : 'neutral'}
            />
            <Stat
              label={t('insights.slowMovingFalling')}
              value={data.lowDemandCount}
              hint={
                data.noSalesHistoryCount === undefined
                  ? undefined
                  : t('insights.noSalesDataCount', { count: data.noSalesHistoryCount })
              }
              icon={<TrendingDown />}
            />
            <Stat
              label={t('insights.availableInventory')}
              value={stockByUnit.length > 0 ? stockByUnit : 0}
              icon={<Boxes />}
            />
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
              icon={<IndianRupee />}
            />
          </StatGrid>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-4">
            <Panel
              title={t('insights.bestSelling30d')}
              icon={<Trophy className="text-primary" aria-hidden />}
            >
              {data.bestSelling.length === 0 ? (
                <p className="text-muted-foreground text-sm">{t('insights.noSales30d')}</p>
              ) : (
                <BarList
                  label={t('insights.bestSelling30d')}
                  rows={data.bestSelling.map((p) => ({
                    key: p.vegetableId,
                    label: nameOf(p),
                    note: `${t('overview.stockLabel')} ${formatQtyWithUnit(p.currentStock, p.unit, t)}`,
                    value: Number(p.totalQtySold30d),
                    text: formatQtyWithUnit(p.totalQtySold30d, p.unit, t),
                  }))}
                />
              )}
            </Panel>

            <Panel
              title={t('insights.increasingDemand')}
              icon={<TrendingUp className="text-primary" aria-hidden />}
            >
              {data.increasingDemand.length === 0 ? (
                <p className="text-muted-foreground text-sm">{t('insights.noTrendingUp')}</p>
              ) : (
                <ShortList items={data.increasingDemand} limit={7}>
                  {trendLine}
                </ShortList>
              )}
            </Panel>

            <Panel
              title={t('insights.decreasingDemand')}
              icon={<TrendingDown className="text-tomato" aria-hidden />}
            >
              {data.decreasingDemand.length === 0 ? (
                <p className="text-muted-foreground text-sm">{t('insights.noTrendingDown')}</p>
              ) : (
                <ShortList items={data.decreasingDemand} limit={7}>
                  {trendLine}
                </ShortList>
              )}
            </Panel>

            <Panel
              title={t('insights.slowMovingWastage')}
              icon={<PackageMinus className="text-turmeric-foreground" aria-hidden />}
            >
              {data.slowMoving.length === 0 && overstocked.length === 0 && (
                <p className="text-muted-foreground text-sm">{t('insights.noSlowOrOverstocked')}</p>
              )}
              {data.slowMoving.length > 0 && (
                <ShortList items={data.slowMoving} limit={3}>
                  {(p) => (
                    <li
                      key={p.vegetableId}
                      className="flex items-baseline justify-between gap-3 py-1.5"
                    >
                      <span className="min-w-0 font-medium break-words">{nameOf(p)}</span>
                      <span className="text-muted-foreground shrink-0 text-xs">
                        {t('insights.sold30dBadge', {
                          qty: formatQtyWithUnit(p.totalQtySold30d, p.unit, t),
                        })}
                      </span>
                    </li>
                  )}
                </ShortList>
              )}
              {overstocked.length > 0 && (
                <div>
                  <h3 className="text-turmeric-foreground text-sm font-semibold">
                    {t('insights.overstockedLabel')}
                  </h3>
                  <ShortList items={overstocked} limit={3}>
                    {(p) => (
                      <li
                        key={p.vegetableId}
                        className="flex items-baseline justify-between gap-3 py-1.5"
                      >
                        <span className="min-w-0 font-medium break-words">{nameOf(p)}</span>
                        <span className="text-muted-foreground shrink-0 text-xs">
                          {p.daysRemaining === null
                            ? t('insights.overstockedBadge')
                            : t('insights.daysStock', {
                                days: formatDaysOfStock(p.daysRemaining, t),
                              })}
                        </span>
                      </li>
                    )}
                  </ShortList>
                </div>
              )}
            </Panel>
          </div>

          <StickyBar
            search={
              <SearchBox
                value={search}
                onChange={setSearch}
                placeholder={t('insights.searchPlaceholder')}
              />
            }
          >
            <FilterSelect<RiskFilter>
              label={t('insights.filterRiskAria')}
              value={riskFilter}
              onChange={setRiskFilter}
              options={[
                { value: 'ALL', label: t('insights.allStockLevels') },
                { value: 'CRITICAL', label: t('insights.criticalDays') },
                { value: 'HIGH', label: t('insights.lowStockDays') },
                { value: 'LOW', label: t('insights.healthyStock') },
                { value: 'NO_DATA', label: t('insights.noSalesData') },
              ]}
            />
            <FilterSelect<TrendFilter>
              label={t('insights.filterTrendAria')}
              value={trendFilter}
              onChange={setTrendFilter}
              options={[
                { value: 'ALL', label: t('insights.allTrends') },
                { value: 'INCREASING', label: t('insights.increasing') },
                { value: 'STABLE', label: t('insights.steady') },
                { value: 'DECREASING', label: t('insights.decreasing') },
                { value: 'NO_DATA', label: t('insights.noSalesData') },
              ]}
            />
            <FilterSelect<SortKey>
              label={t('insights.sortAria')}
              className="xl:ml-auto"
              value={sortBy}
              onChange={setSortBy}
              options={[
                { value: 'RISK_ASC', label: t('insights.sortRisk') },
                { value: 'SUGGESTED_DESC', label: t('insights.sortSuggested') },
                { value: 'SOLD_DESC', label: t('insights.sortSold') },
                { value: 'STOCK_ASC', label: t('insights.sortStock') },
                { value: 'NAME_ASC', label: t('insights.sortName') },
              ]}
            />
          </StickyBar>

          {products.length === 0 ? (
            <EmptyState
              title={t('insights.noMatchTitle')}
              description={t('insights.noMatchDesc')}
            />
          ) : (
            <>
              <CardGrid min="21rem">
                {list.visible.map((p) => (
                  <DemandCard
                    key={p.vegetableId}
                    product={p}
                    horizonDays={data.planningHorizonDays}
                    buyQty={typedQty[p.vegetableId] ?? String(p.suggestedPurchaseQty)}
                    onBuyQtyChange={(value) =>
                      setTypedQty((prev) => ({ ...prev, [p.vegetableId]: value }))
                    }
                  />
                ))}
              </CardGrid>
              <LoadMore
                shown={list.shown}
                total={list.total}
                hasMore={list.hasMore}
                onMore={list.showMore}
              />
            </>
          )}
        </>
      )}
    </PageShell>
  )
}
