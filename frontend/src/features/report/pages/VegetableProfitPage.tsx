import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Coins, Trash2, TrendingDown, TrendingUp } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DataTable } from '@/components/DataTable'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { FilterChips, SearchBox } from '@/components/Filters'
import { PageShell, StickyBar } from '@/components/layout/PageShell'
import { PageHeader } from '@/components/PageHeader'
import { StatGridSkeleton, TableSkeleton } from '@/components/Skeletons'
import { Stat, StatGrid } from '@/components/Stat'
import { VegetableImage } from '@/components/VegetableImage'
import { useVegetableName } from '@/hooks/useVegetableName'
import { toApiError } from '@/lib/api'
import { addDaysIST, todayIST } from '@/lib/dates'
import { dec, formatPrice } from '@/lib/money'
import { formatQtyWithUnit } from '@/lib/i18nFormatters'
import { cn } from '@/lib/utils'
import { useBusinessIntelligenceReport } from '../hooks'
import type { VegetableProfitLineDto } from '../types'

type Period = '7' | '30'
type Show = 'ALL' | 'LOSING' | 'WASTE'

const HIGH_WASTE_PERCENT = 20
const isHighWaste = (line: VegetableProfitLineDto) =>
  dec(line.wastagePercent).gte(HIGH_WASTE_PERCENT)

/** Owner screen (Phase 4.2): money made or lost on each vegetable, and how much of it was thrown away. */
export default function VegetableProfitPage() {
  const { t } = useTranslation()
  const [period, setPeriod] = useState<Period>('7')
  const [show, setShow] = useState<Show>('ALL')
  const [search, setSearch] = useState('')
  const to = todayIST()
  const from = addDaysIST(to, -(Number(period) - 1))
  const query = useBusinessIntelligenceReport(from, to)
  const lines = useMemo(() => query.data?.vegetableProfit ?? [], [query.data])

  const totals = useMemo(() => {
    let net = dec(0)
    let wasteCost = dec(0)
    let losing = 0
    let highWaste = 0
    for (const l of lines) {
      if (l.netProfit != null) net = net.plus(dec(l.netProfit))
      if (l.wastageCost != null) wasteCost = wasteCost.plus(dec(l.wastageCost))
      if (l.lossMaking) losing++
      if (isHighWaste(l)) highWaste++
    }
    return { net, wasteCost, losing, highWaste }
  }, [lines])

  const words = search.trim().toLowerCase()
  const visible = lines.filter(
    (l) =>
      (show === 'ALL' || (show === 'LOSING' ? l.lossMaking : isHighWaste(l))) &&
      (!words ||
        [l.nameEn, l.nameMr, l.nameHi].some((name) => name?.toLowerCase().includes(words))),
  )

  return (
    <PageShell>
      <PageHeader
        title={t('vegProfit.title')}
        subtitle={t('vegProfit.subtitle')}
        breadcrumbs={[{ label: t('staff.groups.money') }, { label: t('vegProfit.title') }]}
        actions={
          <FilterChips<Period>
            label={t('vegProfit.periodLabel')}
            value={period}
            onChange={setPeriod}
            options={[
              { value: '7', label: t('vegProfit.last7'), testId: 'veg-profit-period-7' },
              { value: '30', label: t('vegProfit.last30'), testId: 'veg-profit-period-30' },
            ]}
          />
        }
      />

      {query.isLoading ? (
        <>
          <StatGridSkeleton count={3} />
          <TableSkeleton rows={8} cols={6} />
        </>
      ) : query.isError ? (
        <ErrorState
          message={toApiError(query.error).message}
          onRetry={() => void query.refetch()}
        />
      ) : lines.length === 0 ? (
        <EmptyState title={t('vegProfit.emptyTitle')} description={t('vegProfit.emptyDesc')} />
      ) : (
        <>
          <div data-testid="veg-profit-summary">
            <StatGrid>
              <Stat
                label={t('vegProfit.netProfit')}
                value={formatPrice(totals.net)}
                tone={totals.net.isNegative() ? 'danger' : 'positive'}
                icon={<Coins />}
              />
              <Stat
                label={t('vegProfit.wastageCost')}
                value={formatPrice(totals.wasteCost)}
                tone="warning"
                icon={<Trash2 />}
              />
              <Stat
                label={t('vegProfit.losingCount')}
                value={totals.losing}
                tone={totals.losing > 0 ? 'danger' : 'neutral'}
                icon={<TrendingDown />}
              />
            </StatGrid>
          </div>

          <StickyBar
            search={
              <SearchBox
                value={search}
                onChange={setSearch}
                placeholder={t('bi.searchVegetable')}
              />
            }
          >
            <FilterChips<Show>
              label={t('vegProfit.show')}
              value={show}
              onChange={setShow}
              options={[
                { value: 'ALL', label: t('vegProfit.all'), count: lines.length },
                { value: 'LOSING', label: t('vegProfit.losing'), count: totals.losing },
                { value: 'WASTE', label: t('vegProfit.highWaste'), count: totals.highWaste },
              ]}
            />
          </StickyBar>

          {visible.length === 0 ? (
            <EmptyState title={t('common.noResults')} />
          ) : (
            <DataTable stacked belowStickyBar aria-label={t('vegProfit.title')}>
              <thead>
                <tr>
                  <th className="text-left">{t('staff.stock.vegetable')}</th>
                  <th className="text-right">{t('vegProfit.colSold')}</th>
                  <th className="text-right">{t('vegProfit.colSales')}</th>
                  <th className="text-right">{t('vegProfit.colCost')}</th>
                  <th className="text-right">{t('vegProfit.colWaste')}</th>
                  <th className="text-right">{t('vegProfit.colMargin')}</th>
                  <th className="text-right">{t('vegProfit.netProfit')}</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((line) => (
                  <ProfitRow key={line.vegetableId} line={line} />
                ))}
              </tbody>
            </DataTable>
          )}

          <p className="text-muted-foreground max-w-4xl text-sm">{t('vegProfit.howItWorks')}</p>
          <Button asChild variant="outline" className="self-start">
            <Link to="/staff/price-effect">
              <TrendingUp aria-hidden />
              {t('nav.priceEffect')}
            </Link>
          </Button>
        </>
      )}
    </PageShell>
  )
}

function ProfitRow({ line }: { line: VegetableProfitLineDto }) {
  const { t } = useTranslation()
  const { name } = useVegetableName()

  return (
    <tr data-testid={`veg-profit-${line.vegetableId}`}>
      <td>
        <div className="flex items-center gap-2.5">
          <VegetableImage nameEn={line.nameEn} size="xs" />
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-semibold break-words">{name(line)}</span>
            {line.lossMaking && (
              <Badge variant="destructive">
                <TrendingDown className="size-3" aria-hidden />
                {t('vegProfit.losing')}
              </Badge>
            )}
            {isHighWaste(line) && <Badge variant="warning">{t('vegProfit.highWaste')}</Badge>}
          </div>
        </div>
      </td>
      <td data-label={t('vegProfit.colSold')} className="money-num text-right whitespace-nowrap">
        {formatQtyWithUnit(line.qtySold, line.baseUnit, t)}
      </td>
      <td data-label={t('vegProfit.colSales')} className="money-num text-right whitespace-nowrap">
        {formatPrice(line.revenue)}
      </td>
      <td data-label={t('vegProfit.colCost')} className="money-num text-right whitespace-nowrap">
        {line.estimatedCost != null ? formatPrice(line.estimatedCost) : '—'}
      </td>
      <td data-label={t('vegProfit.colWaste')} className="money-num text-right whitespace-nowrap">
        {formatQtyWithUnit(line.wastageQty, line.baseUnit, t)}{' '}
        <span className="text-muted-foreground">({dec(line.wastagePercent).toFixed(1)}%)</span>
      </td>
      <td data-label={t('vegProfit.colMargin')} className="money-num text-right whitespace-nowrap">
        {line.marginPercent != null ? `${dec(line.marginPercent).toFixed(1)}%` : '—'}
      </td>
      <td data-main="" className="text-right">
        {line.netProfit == null ? (
          <span className="text-muted-foreground block max-w-48 text-xs md:ml-auto">
            {t('vegProfit.noCost')}
          </span>
        ) : (
          <span
            className={cn('money-num font-bold', line.lossMaking ? 'text-tomato' : 'text-primary')}
            data-testid={`veg-profit-net-${line.vegetableId}`}
          >
            {formatPrice(line.netProfit)}
          </span>
        )}
      </td>
    </tr>
  )
}
