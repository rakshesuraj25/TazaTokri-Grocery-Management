import { useState } from 'react'
import { Award, IndianRupee, Repeat, UserX, Users } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { DataTable } from '@/components/DataTable'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { FilterChips, FilterSelect, SearchBox } from '@/components/Filters'
import { StickyBar } from '@/components/layout/PageShell'
import { LoadMore } from '@/components/LoadMore'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { StatGridSkeleton, TableSkeleton } from '@/components/Skeletons'
import { Stat, StatGrid } from '@/components/Stat'
import { Badge } from '@/components/ui/badge'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { fmtDate } from '@/lib/dates'
import { formatMoney } from '@/lib/money'
import { useRetentionInsights, type CustomerSegment } from '../api'
import { QuietRegularsCard } from './QuietRegularsCard'

type SortBy = 'spend' | 'orders' | 'recent'

const SEGMENT_KEYS: Record<CustomerSegment | 'ALL', string> = {
  ALL: 'retention.segAll',
  HIGH_VALUE: 'retention.segHighValue',
  REPEAT: 'retention.segRepeat',
  NEW: 'retention.segNew',
  INACTIVE: 'retention.segInactive',
  ACTIVE: 'retention.segActive',
}

/** Who buys, how often and how much. The dates only change how many customers count as new. */
export function CustomersTab({ from, to }: { from: string; to: string }) {
  const { t } = useTranslation()
  const [segment, setSegment] = useState<CustomerSegment | 'ALL'>('ALL')
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState<SortBy>('spend')

  const query = useRetentionInsights({
    from,
    to,
    segment: segment === 'ALL' ? undefined : segment,
    search: useDebouncedValue(search.trim()),
    sortBy,
  })
  const totals = query.data?.pages[0]
  const customers = query.data?.pages.flatMap((part) => part.customers) ?? []

  if (query.isError && !totals) return <ErrorState onRetry={() => void query.refetch()} />

  return (
    <>
      {!totals ? (
        <StatGridSkeleton count={5} />
      ) : (
        <StatGrid>
          <Stat
            label={t('retention.totalCustomers')}
            value={totals.totalCustomers}
            hint={t('retention.newInPeriod', { count: totals.newCustomersInPeriod })}
            icon={<Users />}
          />
          <Stat
            label={t('retention.repeatCustomers')}
            value={`${totals.repeatCustomers} (${totals.repeatPurchaseRate}%)`}
            hint={t('retention.repeatHint')}
            icon={<Repeat />}
            tone="positive"
          />
          <Stat
            label={t('retention.highValue')}
            value={totals.highValueCustomers}
            hint={t('retention.highValueHint', { amount: formatMoney(totals.highValueThreshold) })}
            icon={<Award />}
            tone="positive"
          />
          <Stat
            label={t('retention.avgCustomer')}
            value={formatMoney(totals.averageLifetimeSpend)}
            hint={t('retention.avgOrdersHint', { avg: totals.averageOrderFrequency })}
            icon={<IndianRupee />}
          />
          <Stat
            label={t('retention.inactiveCustomers')}
            value={totals.inactiveCustomers}
            hint={t('retention.daysSinceOrder', { days: totals.inactiveDaysThreshold })}
            icon={<UserX />}
            tone={totals.inactiveCustomers > 0 ? 'warning' : 'neutral'}
            active={segment === 'INACTIVE'}
            onClick={() => setSegment((now) => (now === 'INACTIVE' ? 'ALL' : 'INACTIVE'))}
          />
        </StatGrid>
      )}

      <QuietRegularsCard />

      <StickyBar
        search={
          <SearchBox
            value={search}
            onChange={setSearch}
            placeholder={t('retention.searchPlaceholder')}
          />
        }
      >
        <FilterChips
          label={t('retention.colSegment')}
          value={segment}
          onChange={setSegment}
          options={(['ALL', 'HIGH_VALUE', 'REPEAT', 'NEW', 'INACTIVE', 'ACTIVE'] as const).map(
            (value) => ({
              value,
              label: t(SEGMENT_KEYS[value]),
            }),
          )}
        />
        <FilterSelect
          label={t('retention.sortAria')}
          value={sortBy}
          onChange={setSortBy}
          options={[
            { value: 'spend', label: t('retention.sortSpend') },
            { value: 'orders', label: t('retention.sortOrders') },
            { value: 'recent', label: t('retention.sortRecent') },
          ]}
        />
      </StickyBar>

      {!totals ? (
        <TableSkeleton rows={8} cols={6} />
      ) : customers.length === 0 ? (
        <EmptyState
          icon={<Users className="size-7" aria-hidden />}
          title={t('retention.noCustomersTitle')}
          description={t('retention.noCustomersDesc')}
        />
      ) : (
        <>
          <DataTable compact stacked belowStickyBar aria-label={t('retention.customersTab')}>
            <thead>
              <tr>
                <th className="text-left">{t('retention.colCustomer')}</th>
                <th className="text-left">{t('retention.colSegment')}</th>
                <th className="text-right">{t('retention.colOrders')}</th>
                <th className="text-right">{t('retention.colTotalSpend')}</th>
                <th className="text-right">{t('retention.colAov')}</th>
                <th className="text-right">{t('retention.colLoyalty')}</th>
                <th className="text-left">{t('retention.colLastOrder')}</th>
              </tr>
            </thead>
            <tbody>
              {customers.map((c) => (
                <tr key={c.customerId}>
                  <td>
                    <span className="block font-semibold break-words">{c.fullName}</span>
                    <span className="text-muted-foreground block text-xs font-normal">
                      {c.phone}
                    </span>
                  </td>
                  <td>
                    <Badge
                      variant={
                        c.segment === 'HIGH_VALUE' || c.segment === 'REPEAT'
                          ? 'success'
                          : c.segment === 'INACTIVE'
                            ? 'warning'
                            : 'secondary'
                      }
                    >
                      {t(SEGMENT_KEYS[c.segment])}
                    </Badge>
                  </td>
                  <td data-label={t('retention.colOrders')} className="text-right">
                    {c.totalOrders}
                  </td>
                  <td data-main="" className="text-right font-bold">
                    <MoneyDisplay value={c.totalSpend} />
                  </td>
                  <td data-label={t('retention.colAov')} className="text-right">
                    <MoneyDisplay value={c.averageOrderValue} />
                  </td>
                  <td data-label={t('retention.colLoyalty')} className="text-right">
                    {c.loyaltyBalance}
                  </td>
                  <td data-label={t('retention.colLastOrder')} className="text-muted-foreground">
                    {c.lastOrderDate
                      ? `${fmtDate(c.lastOrderDate)} (${t('retention.daysAgo', { days: c.daysSinceLastOrder })})`
                      : t('retention.never')}
                  </td>
                </tr>
              ))}
            </tbody>
          </DataTable>
          <LoadMore
            shown={customers.length}
            total={totals.totalMatchingCustomers}
            hasMore={query.hasNextPage}
            onMore={() => void query.fetchNextPage()}
            loading={query.isFetchingNextPage}
            failed={query.isFetchNextPageError}
          />
        </>
      )}
    </>
  )
}
