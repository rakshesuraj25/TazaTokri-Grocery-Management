import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { TrendingDown } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { PageHeader } from '@/components/PageHeader'
import { Stat } from '@/components/Stat'
import { useVegetableName } from '@/hooks/useVegetableName'
import { toApiError } from '@/lib/api'
import { addDaysIST, todayIST } from '@/lib/dates'
import { dec, formatPrice } from '@/lib/money'
import { formatQtyWithUnit } from '@/lib/i18nFormatters'
import { useBusinessIntelligenceReport } from '../hooks'
import type { VegetableProfitLineDto } from '../types'

type Period = 7 | 30

/** Owner screen (Phase 4.2): money made or lost on each vegetable, and how much of it was thrown away. */
export default function VegetableProfitPage() {
  const { t } = useTranslation()
  const [period, setPeriod] = useState<Period>(7)
  const to = todayIST()
  const from = addDaysIST(to, -(period - 1))
  const query = useBusinessIntelligenceReport(from, to)
  const lines = useMemo(() => query.data?.vegetableProfit ?? [], [query.data])

  const totals = useMemo(() => {
    let net = dec(0)
    let wasteCost = dec(0)
    let losing = 0
    for (const l of lines) {
      if (l.netProfit != null) net = net.plus(dec(l.netProfit))
      if (l.wastageCost != null) wasteCost = wasteCost.plus(dec(l.wastageCost))
      if (l.lossMaking) losing++
    }
    return { net, wasteCost, losing }
  }, [lines])

  return (
    <div className="mx-auto max-w-4xl space-y-5 p-4 sm:p-5">
      <PageHeader
        title={t('vegProfit.title')}
        subtitle={t('vegProfit.subtitle')}
        breadcrumbs={[{ label: t('staff.groups.money') }, { label: t('vegProfit.title') }]}
        actions={
          <div className="bg-muted inline-flex rounded-full p-1" role="group" aria-label={t('vegProfit.periodLabel')}>
            {([7, 30] as Period[]).map((days) => (
              <Button
                key={days}
                type="button"
                size="sm"
                variant={period === days ? 'default' : 'ghost'}
                className="rounded-full text-xs"
                aria-pressed={period === days}
                data-testid={`veg-profit-period-${days}`}
                onClick={() => setPeriod(days)}
              >
                {t(`vegProfit.last${days}`)}
              </Button>
            ))}
          </div>
        }
      />

      {query.isLoading ? (
        <Card className="text-muted-foreground rounded-3xl p-6 text-center text-sm">{t('vegProfit.loading')}</Card>
      ) : query.isError ? (
        <ErrorState message={toApiError(query.error).message} onRetry={() => void query.refetch()} />
      ) : lines.length === 0 ? (
        <EmptyState title={t('vegProfit.emptyTitle')} description={t('vegProfit.emptyDesc')} />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-3" data-testid="veg-profit-summary">
            <Stat
              label={t('vegProfit.netProfit')}
              value={formatPrice(totals.net)}
              tone={totals.net.isNegative() ? 'danger' : 'positive'}
            />
            <Stat label={t('vegProfit.wastageCost')} value={formatPrice(totals.wasteCost)} tone="warning" />
            <Stat
              label={t('vegProfit.losingCount')}
              value={totals.losing}
              tone={totals.losing > 0 ? 'danger' : 'neutral'}
            />
          </div>

          <p className="text-muted-foreground text-sm">{t('vegProfit.howItWorks')}</p>

          <Card className="rounded-3xl border">
            <CardContent className="p-0">
              <ul className="divide-border divide-y">
                {lines.map((line) => (
                  <ProfitRow key={line.vegetableId} line={line} />
                ))}
              </ul>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}

function ProfitRow({ line }: { line: VegetableProfitLineDto }) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const uncosted = line.netProfit == null
  const wastePct = dec(line.wastagePercent)

  return (
    <li className="flex items-start justify-between gap-3 px-4 py-3" data-testid={`veg-profit-${line.vegetableId}`}>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{name(line)}</span>
          {line.lossMaking && (
            <Badge variant="destructive" className="gap-1 text-[11px]">
              <TrendingDown className="size-3" aria-hidden />
              {t('vegProfit.losing')}
            </Badge>
          )}
          {wastePct.gte(20) && (
            <Badge variant="warning" className="text-[11px]">
              {t('vegProfit.highWaste')}
            </Badge>
          )}
        </div>
        <div className="text-muted-foreground text-xs">
          {t('vegProfit.soldLine', {
            qty: formatQtyWithUnit(line.qtySold, line.baseUnit, t),
            revenue: formatPrice(line.revenue),
          })}
        </div>
        <div className="text-muted-foreground text-xs">
          {t('vegProfit.wasteLine', {
            qty: formatQtyWithUnit(line.wastageQty, line.baseUnit, t),
            pct: wastePct.toFixed(1),
          })}
        </div>
      </div>
      <div className="shrink-0 text-right">
        {uncosted ? (
          <div className="text-muted-foreground max-w-[9rem] text-xs">{t('vegProfit.noCost')}</div>
        ) : (
          <>
            <div
              className={`money-num font-semibold ${line.lossMaking ? 'text-tomato' : 'text-primary'}`}
              data-testid={`veg-profit-net-${line.vegetableId}`}
            >
              {formatPrice(line.netProfit)}
            </div>
            {line.marginPercent != null && (
              <div className="text-muted-foreground money-num text-xs">
                {t('vegProfit.margin', { pct: dec(line.marginPercent).toFixed(1) })}
              </div>
            )}
          </>
        )}
      </div>
    </li>
  )
}
