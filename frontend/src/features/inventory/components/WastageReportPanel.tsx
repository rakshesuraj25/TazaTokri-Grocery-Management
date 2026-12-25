import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { ClipboardList, Leaf, Trash2, TrendingDown } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { BarList } from '@/components/BarList'
import { DataTable } from '@/components/DataTable'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { FilterChips } from '@/components/Filters'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { Panel } from '@/components/Panel'
import { ShortList } from '@/components/ShortList'
import { Stat, StatGrid } from '@/components/Stat'
import { VegetableImage } from '@/components/VegetableImage'
import { useWastageReport } from '@/features/report/hooks'
import { useVegetableName } from '@/hooks/useVegetableName'
import { fmtDate, fmtDateTime, todayIST } from '@/lib/dates'
import { formatQtyWithUnit, translateUnit } from '@/lib/i18nFormatters'
import { formatMoney } from '@/lib/money'

/** The reasons offered when wastage is recorded are saved in English; show them in the user's language. */
const REASON_KEY: Record<string, string> = {
  spoiled: 'staff.stock.reasonSpoiled',
  damaged: 'staff.stock.reasonDamaged',
  expired: 'staff.stock.reasonExpired',
  trimmed: 'staff.stock.reasonTrimmed',
  returned: 'staff.stock.reasonReturned',
  other: 'staff.stock.reasonOther',
}

function reasonLabel(reason: string, t: TFunction): string {
  const key = REASON_KEY[reason.trim().toLowerCase()]
  return key ? t(key) : reason
}

export function WastageReportPanel() {
  const { t } = useTranslation()
  const { name: vegName } = useVegetableName()
  const [date, setDate] = useState<string>(() => todayIST())
  const [period, setPeriod] = useState<'daily' | 'weekly'>('daily')

  const report = useWastageReport(date)
  const data = report.data

  if (report.isError || (!data && !report.isLoading && !report.isPending)) {
    return <ErrorState onRetry={() => void report.refetch()} />
  }

  const summary = data && (period === 'daily' ? data.daily : data.weekly)

  return (
    <Panel
      data-testid="wastage-report-panel"
      title={t('staff.stock.wastageReportTitle')}
      icon={<Trash2 className="text-tomato" aria-hidden />}
      description={
        data &&
        `${period === 'daily' ? fmtDate(data.date) : `${fmtDate(data.weekStart)} – ${fmtDate(data.date)}`} · ${t('staff.stock.wastageCostBasisNote')}`
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        <FilterChips
          label={t('staff.stock.wastagePeriod')}
          value={period}
          onChange={setPeriod}
          options={[
            { value: 'daily', label: t('staff.stock.dailyTab') },
            { value: 'weekly', label: t('staff.stock.weeklyTab') },
          ]}
        />
        <Input
          type="date"
          value={date}
          max={todayIST()}
          onChange={(e) => e.target.value && setDate(e.target.value)}
          aria-label={t('staff.stock.wastageReportDate')}
          className="h-9 w-38 pointer-coarse:h-11"
        />
      </div>

      {!data || !summary ? (
        <div className="skeleton h-40 rounded-xl" />
      ) : (
        <>
          <StatGrid>
            <Stat
              label={t('staff.stock.wastageEntries')}
              value={summary.totalEntries}
              icon={<ClipboardList />}
            />
            <Stat
              label={t('staff.stock.affectedVegetables')}
              value={summary.byVegetable.length}
              icon={<Leaf />}
            />
            <Stat
              label={t('staff.stock.estimatedCostLoss')}
              value={formatMoney(summary.totalEstimatedLoss)}
              icon={<TrendingDown />}
              tone={Number(summary.totalEstimatedLoss) > 0 ? 'danger' : 'neutral'}
            />
          </StatGrid>

          {summary.totalEntries === 0 ? (
            <EmptyState compact title={t('staff.stock.noWastageInPeriod')} />
          ) : (
            <div className="grid grid-cols-1 gap-x-6 gap-y-4 lg:grid-cols-2">
              <div className="space-y-2">
                <h3 className="text-sm font-bold">{t('staff.stock.byReason')}</h3>
                <BarList
                  label={t('staff.stock.byReason')}
                  rows={summary.byReason.map((r) => ({
                    key: r.reason,
                    label: reasonLabel(r.reason, t),
                    note: t('staff.stock.entries', { count: r.entries }),
                    value: Number(r.estimatedLoss),
                    text: formatMoney(r.estimatedLoss),
                  }))}
                />
              </div>

              <div className="space-y-1">
                <h3 className="text-sm font-bold">{t('staff.stock.byVegetable')}</h3>
                <ShortList items={summary.byVegetable}>
                  {(v) => (
                    <li
                      key={String(v.vegetableId)}
                      className="flex items-center justify-between gap-3 py-2"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <VegetableImage nameEn={v.nameEn} size="xs" />
                        <div className="min-w-0">
                          <p className="font-semibold break-words">{vegName(v)}</p>
                          <p className="text-muted-foreground text-xs">
                            {v.avgPurchaseCostPerUnit !== null
                              ? t('staff.stock.boughtAt', {
                                  price: formatMoney(v.avgPurchaseCostPerUnit),
                                  unit: translateUnit(v.baseUnit, t),
                                })
                              : t('staff.stock.noCostData')}
                          </p>
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="money-num font-semibold">
                          {formatQtyWithUnit(v.quantity, v.baseUnit, t)}
                        </p>
                        {v.estimatedLoss !== null && (
                          <p className="text-tomato money-num text-xs font-bold">
                            {formatMoney(v.estimatedLoss)}
                          </p>
                        )}
                      </div>
                    </li>
                  )}
                </ShortList>
              </div>
            </div>
          )}

          {data.entries.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-bold">{t('staff.stock.wastageLogTitle')}</h3>
              <DataTable bare aria-label={t('staff.stock.wastageLogTitle')}>
                <thead>
                  <tr>
                    <th className="text-left">{t('common.date')}</th>
                    <th className="text-left">{t('staff.stock.vegetable')}</th>
                    <th className="text-right">{t('staff.stock.quantity')}</th>
                    <th className="text-left">{t('staff.stock.wastageReason')}</th>
                    <th className="text-left">{t('staff.stock.recordedBy')}</th>
                    <th className="text-right">{t('staff.stock.estLossShort')}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.entries.map((entry) => (
                    <tr key={String(entry.id)}>
                      <td className="text-muted-foreground whitespace-nowrap">
                        {fmtDateTime(entry.createdAt)}
                      </td>
                      <td className="font-semibold">{vegName({ nameEn: entry.vegetableName })}</td>
                      <td className="money-num text-right font-semibold whitespace-nowrap">
                        {formatQtyWithUnit(entry.quantity, entry.baseUnit, t)}
                      </td>
                      <td>
                        <Badge variant="outline">{reasonLabel(entry.reason, t)}</Badge>
                        {entry.note && entry.note.toLowerCase() !== entry.reason.toLowerCase() && (
                          <span className="text-muted-foreground ml-1.5 text-xs">{entry.note}</span>
                        )}
                      </td>
                      <td className="text-muted-foreground">
                        {entry.createdByName ?? `#${entry.createdBy ?? '-'}`}
                      </td>
                      <td className="text-right font-bold whitespace-nowrap">
                        {entry.estimatedLoss !== null ? (
                          <MoneyDisplay value={entry.estimatedLoss} className="text-tomato" />
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
            </div>
          )}
        </>
      )}
    </Panel>
  )
}
