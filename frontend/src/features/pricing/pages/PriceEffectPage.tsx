import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { DataTable } from '@/components/DataTable'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { PageShell } from '@/components/layout/PageShell'
import { PageHeader } from '@/components/PageHeader'
import { TableSkeleton } from '@/components/Skeletons'
import { VegetableImage } from '@/components/VegetableImage'
import { useVegetableName } from '@/hooks/useVegetableName'
import { toApiError } from '@/lib/api'
import { formatQtyWithUnit } from '@/lib/i18nFormatters'
import { formatPrice } from '@/lib/money'
import { usePriceEffect, type PriceEffectLine } from '../priceEffectApi'

/** Owner screen (Phase 11.3): cheaper days against dearer days for each vegetable. Only shows, changes nothing. */
export default function PriceEffectPage() {
  const { t } = useTranslation()
  const query = usePriceEffect()
  const data = query.data

  return (
    <PageShell>
      <PageHeader
        title={t('priceEffect.title')}
        subtitle={t('priceEffect.subtitle')}
        breadcrumbs={[
          { label: t('staff.groups.money') },
          { label: t('nav.vegetableProfit'), to: '/staff/vegetable-profit' },
          { label: t('priceEffect.title') },
        ]}
      />
      {query.isLoading ? (
        <TableSkeleton rows={6} cols={5} />
      ) : query.isError || !data ? (
        <ErrorState
          message={toApiError(query.error).message}
          onRetry={() => void query.refetch()}
        />
      ) : data.lines.length === 0 ? (
        <EmptyState
          title={t('priceEffect.emptyTitle')}
          description={t('priceEffect.emptyDesc', {
            needed: data.neededDaysEach,
            days: data.openDays,
          })}
        />
      ) : (
        <>
          <DataTable stacked aria-label={t('priceEffect.title')}>
            <thead>
              <tr>
                <th className="text-left">{t('staff.stock.vegetable')}</th>
                <th className="text-right">{t('priceEffect.colPrice')}</th>
                <th className="text-right">{t('priceEffect.colSold')}</th>
                <th className="text-right">{t('priceEffect.colLeft')}</th>
                <th className="text-right">{t('priceEffect.colBetter')}</th>
              </tr>
            </thead>
            <tbody>
              {data.lines.map((line) => (
                <EffectRow key={line.vegetableId} line={line} />
              ))}
            </tbody>
          </DataTable>
          <div className="text-muted-foreground max-w-4xl space-y-1 text-sm">
            {data.notEnough > 0 && <p>{t('priceEffect.notEnough', { count: data.notEnough })}</p>}
            <p>{t('priceEffect.howItWorks')}</p>
          </div>
        </>
      )}
    </PageShell>
  )
}

function EffectRow({ line }: { line: PriceEffectLine }) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const { cheaper, dearer } = line

  return (
    <tr data-testid={`price-effect-${line.vegetableId}`}>
      <td>
        <div className="flex items-center gap-2.5">
          <VegetableImage nameEn={line.nameEn} size="xs" />
          <span className="font-semibold break-words">{name(line)}</span>
        </div>
      </td>
      <td data-label={t('priceEffect.colPrice')} className="money-num text-right whitespace-nowrap">
        {formatPrice(cheaper.price)} → {formatPrice(dearer.price)}
      </td>
      <td data-label={t('priceEffect.colSold')} className="money-num text-right whitespace-nowrap">
        {formatQtyWithUnit(cheaper.soldPerDay, line.unit, t, 1)} →{' '}
        {formatQtyWithUnit(dearer.soldPerDay, line.unit, t, 1)}
      </td>
      <td data-label={t('priceEffect.colLeft')} className="money-num text-right">
        {cheaper.leftPerDay == null || dearer.leftPerDay == null ? (
          <span className="text-muted-foreground text-xs">{t('priceEffect.costUnknown')}</span>
        ) : (
          <span className="whitespace-nowrap">
            {formatPrice(cheaper.leftPerDay)} → {formatPrice(dearer.leftPerDay)}
          </span>
        )}
      </td>
      <td data-main="" className="text-right">
        {line.better === 'NO_CLEAR_DIFFERENCE' ? (
          <span className="text-muted-foreground text-sm">{t('priceEffect.noDifference')}</span>
        ) : (
          <Badge variant="success">
            {t(line.better === 'CHEAPER' ? 'priceEffect.cheaper' : 'priceEffect.dearer')}
          </Badge>
        )}
      </td>
    </tr>
  )
}
