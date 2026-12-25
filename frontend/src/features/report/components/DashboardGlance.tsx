import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import {
  Bike,
  CheckCircle2,
  ChevronRight,
  ListChecks,
  Package,
  ShoppingCart,
  Wallet,
} from 'lucide-react'
import { Panel } from '@/components/Panel'
import { Stat, StatGrid } from '@/components/Stat'
import { usePasswordRequests } from '@/features/customer-help/hooks'
import { useWaitingCounts } from '@/features/stock-count/api'
import { dec, formatMoney } from '@/lib/money'
import type { BusinessOverviewResponse } from '../overviewApi'

interface AttentionItem {
  key: string
  text: string
  to: string
  tone: 'danger' | 'warning'
}

/** Owner's "read the day in 5 seconds" strip: 4 numbers, each a link to the page behind it. */
export function DashboardGlance({ data }: { data: BusinessOverviewResponse }) {
  const { t } = useTranslation()
  const { kpis, financials, moneyReceived } = data
  const cashWithRiders = financials.codPendingSettlement
  const salesUp = dec(kpis.salesChangeAmount).gte(0)

  return (
    <section aria-label={t('overview.glanceTitle')} data-testid="dashboard-glance">
      <StatGrid>
        <Stat
          label={t('overview.glanceSales')}
          value={formatMoney(kpis.todaySales)}
          icon={<ShoppingCart />}
          to="/staff/reports"
          // Before the first bill of the day "-100%" would look like bad news, so show yesterday's total.
          hint={
            kpis.salesChangePercent !== null && dec(kpis.todaySales).gt(0) ? (
              <span className={salesUp ? 'text-primary font-semibold' : undefined}>
                {salesUp && '+'}
                {kpis.salesChangePercent}% {t('overview.vsYesterday')}
              </span>
            ) : (
              t('overview.yesterdayAmount', { amount: formatMoney(kpis.yesterdaySales) })
            )
          }
        />
        <Stat
          label={t('overview.glanceReceived')}
          value={moneyReceived ? formatMoney(moneyReceived.total) : '—'}
          tone="positive"
          icon={<Wallet />}
          to="/staff/payments"
        />
        <Stat
          label={t('overview.glanceWaiting')}
          value={kpis.pendingOrders}
          tone={kpis.pendingOrders > 0 ? 'warning' : undefined}
          icon={<Package />}
          to="/staff/orders"
        />
        <Stat
          label={t('overview.glanceRiderCash')}
          value={formatMoney(cashWithRiders)}
          tone={dec(cashWithRiders).gt(0) ? 'warning' : undefined}
          icon={<Bike />}
          to="/staff/riders"
        />
      </StatGrid>
    </section>
  )
}

/** What needs doing now, most urgent first. */
export function NeedsAttentionPanel({ data }: { data: BusinessOverviewResponse }) {
  const { t } = useTranslation()
  const { orderStatus, inventoryAlerts, financials } = data

  const outOfStock = inventoryAlerts.filter((a) => a.alertType === 'OUT_OF_STOCK').length
  const runningLow = inventoryAlerts.length - outOfStock
  const cashWithRiders = financials.codPendingSettlement
  const supplierDue = financials.supplierOutstandingPayable

  const passwordRequests = usePasswordRequests(true).data?.length ?? 0
  const waitingCounts = useWaitingCounts(true).data?.length ?? 0

  const attention: AttentionItem[] = []
  if (passwordRequests > 0)
    attention.push({
      key: 'password',
      text: t('customerHelp.attention', { count: passwordRequests }),
      to: '/staff/customer-help',
      tone: 'danger',
    })
  if (orderStatus.pendingConfirmation > 0)
    attention.push({
      key: 'confirm',
      text: t('overview.attnConfirm', { count: orderStatus.pendingConfirmation }),
      to: '/staff/orders',
      tone: 'danger',
    })
  if (orderStatus.confirmed > 0)
    attention.push({
      key: 'pack',
      text: t('overview.attnPack', { count: orderStatus.confirmed }),
      to: '/staff/orders',
      tone: 'warning',
    })
  if (outOfStock > 0)
    attention.push({
      key: 'oos',
      text: t('overview.attnOutOfStock', { count: outOfStock }),
      to: '/staff/stock',
      tone: 'danger',
    })
  if (runningLow > 0)
    attention.push({
      key: 'low',
      text: t('overview.attnRunningLow', { count: runningLow }),
      to: '/staff/buy-list',
      tone: 'warning',
    })
  if (waitingCounts > 0)
    attention.push({
      key: 'count',
      text: t('stockCount.attention', { count: waitingCounts }),
      to: '/staff/stock-count',
      tone: 'warning',
    })
  if (dec(cashWithRiders).gt(0))
    attention.push({
      key: 'riders',
      text: t('overview.attnRiderCash', { amount: formatMoney(cashWithRiders) }),
      to: '/staff/riders',
      tone: 'warning',
    })
  if (dec(supplierDue).gt(0))
    attention.push({
      key: 'suppliers',
      text: t('overview.attnSupplierDue', { amount: formatMoney(supplierDue) }),
      to: '/staff/suppliers',
      tone: 'warning',
    })

  return (
    <Panel
      title={t('overview.attnTitle')}
      icon={<ListChecks className="text-primary" aria-hidden />}
    >
      {attention.length === 0 ? (
        <p
          className="text-primary flex items-center gap-2 text-sm font-semibold"
          data-testid="attention-clear"
        >
          <CheckCircle2 className="size-4" aria-hidden />
          {t('overview.attnAllClear')}
        </p>
      ) : (
        <ul className="divide-border divide-y" data-testid="attention-list">
          {attention.map((item) => (
            <li key={item.key}>
              <Link
                to={item.to}
                className="hover:bg-secondary -mx-2 flex min-h-11 items-center gap-2.5 rounded-lg px-2 py-2 text-sm font-medium transition-colors"
              >
                <span
                  aria-hidden
                  className={`size-2 shrink-0 rounded-full ${item.tone === 'danger' ? 'bg-tomato' : 'bg-turmeric'}`}
                />
                <span className="flex-1">{item.text}</span>
                <ChevronRight className="text-muted-foreground size-4 shrink-0" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}
