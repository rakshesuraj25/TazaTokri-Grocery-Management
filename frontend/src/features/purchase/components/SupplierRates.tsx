import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { DataTable } from '@/components/DataTable'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { FilterChips, SearchBox } from '@/components/Filters'
import { StickyBar } from '@/components/layout/PageShell'
import { LoadMore } from '@/components/LoadMore'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { TableSkeleton } from '@/components/Skeletons'
import { useShowMore } from '@/hooks/useShowMore'
import { useVegetableName } from '@/hooks/useVegetableName'
import { api } from '@/lib/api'
import { fmtDate } from '@/lib/dates'
import { translateUnit } from '@/lib/i18nFormatters'
import { cn } from '@/lib/utils'

interface SupplierRate {
  supplierId: number
  supplierName: string
  lastRate: string | number
  lastDate: string
  lowestRate: string | number
  averageRate: string | number
  purchases: number
  cheapestLastRate: boolean
}

interface VegetableRates {
  vegetableId: number
  vegetable: string
  unit: string | null
  suppliers: SupplierRate[]
}

type Days = '30' | '90' | '180'

/** Read-only: what each supplier charged per vegetable recently. Sits directly inside a PageShell. */
export function SupplierRates() {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const [days, setDays] = useState<Days>('90')
  const [search, setSearch] = useState('')
  const rates = useQuery({
    queryKey: ['purchase', 'rate-comparison', Number(days)],
    queryFn: () => api.get<VegetableRates[]>(`/api/suppliers/rate-comparison?days=${days}`),
  })

  const words = search.trim().toLowerCase()
  const found = (rates.data ?? []).filter(
    (v) =>
      !words ||
      [v.vegetable, name({ nameEn: v.vegetable }), ...v.suppliers.map((s) => s.supplierName)].some(
        (text) => text.toLowerCase().includes(words),
      ),
  )
  const more = useShowMore(found, 20, `${days}|${words}`)

  return (
    <>
      <p className="text-muted-foreground text-sm">{t('suppliers.ratesHint')}</p>
      <StickyBar
        search={
          <SearchBox
            value={search}
            onChange={setSearch}
            placeholder={t('staff.purchase.searchHint')}
          />
        }
      >
        <FilterChips<Days>
          label={t('suppliers.ratesPeriod')}
          value={days}
          onChange={setDays}
          options={(['30', '90', '180'] as const).map((d) => ({
            value: d,
            label: t('suppliers.ratesDays', { count: Number(d) }),
          }))}
        />
      </StickyBar>

      {rates.isError ? (
        <ErrorState onRetry={() => void rates.refetch()} />
      ) : !rates.data ? (
        <TableSkeleton rows={8} cols={6} />
      ) : found.length === 0 ? (
        <EmptyState title={words ? t('common.noResults') : t('suppliers.ratesNone')} />
      ) : (
        <>
          <DataTable stacked belowStickyBar aria-label={t('suppliers.ratesTitle')}>
            <thead>
              <tr>
                <th className="text-left">{t('suppliers.ratesVegetable')}</th>
                <th className="text-left">{t('suppliers.ratesSupplier')}</th>
                <th className="text-right">{t('suppliers.ratesLowest')}</th>
                <th className="text-right">{t('suppliers.ratesAverage')}</th>
                <th className="text-right">{t('suppliers.ratesPurchases')}</th>
                <th className="text-right">{t('suppliers.ratesLast')}</th>
              </tr>
            </thead>
            <tbody>
              {more.visible.flatMap((v) =>
                v.suppliers.map((s, idx) => (
                  <tr key={`${v.vegetableId}-${s.supplierId}`}>
                    <td className="font-semibold">
                      {/* Said once per vegetable on a wide screen; on a phone every line needs its own title. */}
                      <span className={cn(idx > 0 && 'md:sr-only')}>
                        {name({ nameEn: v.vegetable })}
                      </span>
                    </td>
                    <td data-wide="">
                      {s.supplierName}{' '}
                      {s.cheapestLastRate && (
                        <Badge variant="success">{t('suppliers.ratesCheapest')}</Badge>
                      )}
                    </td>
                    <td data-label={t('suppliers.ratesLowest')} className="text-right">
                      <MoneyDisplay value={s.lowestRate} />
                    </td>
                    <td data-label={t('suppliers.ratesAverage')} className="text-right">
                      <MoneyDisplay value={s.averageRate} />
                    </td>
                    <td data-label={t('suppliers.ratesPurchases')} className="money-num text-right">
                      {s.purchases}
                    </td>
                    <td data-main="" className="text-right whitespace-nowrap">
                      <MoneyDisplay value={s.lastRate} className="font-bold" />
                      {v.unit && (
                        <span className="text-muted-foreground text-xs">
                          {' '}
                          / {translateUnit(v.unit, t)}
                        </span>
                      )}
                      <span className="text-muted-foreground block text-xs">
                        {fmtDate(s.lastDate)}
                      </span>
                    </td>
                  </tr>
                )),
              )}
            </tbody>
          </DataTable>
          <LoadMore
            shown={more.shown}
            total={more.total}
            hasMore={more.hasMore}
            onMore={more.showMore}
          />
        </>
      )}
    </>
  )
}
