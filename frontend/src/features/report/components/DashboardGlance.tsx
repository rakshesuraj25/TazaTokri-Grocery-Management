import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { CheckCircle2, ChevronRight } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Stat } from '@/components/Stat'
import { dec, formatMoney } from '@/lib/money'
import type { BusinessOverviewResponse } from '../overviewApi'

interface AttentionItem {
  key: string
  text: string
  to: string
  tone: 'danger' | 'warning'
}

/** Owner's "read the day in 5 seconds" strip: 4 numbers and what needs doing now. */
export function DashboardGlance({ data }: { data: BusinessOverviewResponse }) {
  const { t } = useTranslation()
  const { kpis, orderStatus, inventoryAlerts, financials, moneyReceived } = data

  const outOfStock = inventoryAlerts.filter((a) => a.alertType === 'OUT_OF_STOCK').length
  const runningLow = inventoryAlerts.length - outOfStock
  const cashWithRiders = financials.codPendingSettlement
  const supplierDue = financials.supplierOutstandingPayable

  const attention: AttentionItem[] = []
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
      to: '/staff/purchases/new',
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
    <section aria-label={t('overview.glanceTitle')} className="space-y-3" data-testid="dashboard-glance">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label={t('overview.glanceSales')} value={formatMoney(kpis.todaySales)} />
        <Stat
          label={t('overview.glanceReceived')}
          value={moneyReceived ? formatMoney(moneyReceived.total) : '—'}
          tone="positive"
        />
        <Stat
          label={t('overview.glanceWaiting')}
          value={kpis.pendingOrders}
          tone={kpis.pendingOrders > 0 ? 'warning' : undefined}
        />
        <Stat
          label={t('overview.glanceRiderCash')}
          value={formatMoney(cashWithRiders)}
          tone={dec(cashWithRiders).gt(0) ? 'warning' : undefined}
        />
      </div>

      <Card className="border-border rounded-2xl border p-4 shadow-[var(--shadow-card)]">
        <h2 className="mb-2 text-sm font-bold">{t('overview.attnTitle')}</h2>
        {attention.length === 0 ? (
          <p className="text-primary flex items-center gap-2 text-sm font-semibold" data-testid="attention-clear">
            <CheckCircle2 className="size-4" aria-hidden />
            {t('overview.attnAllClear')}
          </p>
        ) : (
          <ul className="divide-border divide-y" data-testid="attention-list">
            {attention.map((item) => (
              <li key={item.key}>
                <Link
                  to={item.to}
                  className="hover:bg-muted/60 -mx-2 flex min-h-11 items-center gap-2.5 rounded-md px-2 py-2 text-sm font-medium"
                >
                  <span
                    aria-hidden
                    className={`size-2 shrink-0 rounded-full ${
                      item.tone === 'danger' ? 'bg-tomato' : 'bg-turmeric'
                    }`}
                  />
                  <span className="flex-1">{item.text}</span>
                  <ChevronRight className="text-muted-foreground size-4 shrink-0" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </section>
  )
}
