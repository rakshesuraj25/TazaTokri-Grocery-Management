import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Card } from '@/components/ui/card'
import { formatMoney } from '@/lib/money'
import type { BusinessOverviewResponse } from '../overviewApi'

const CARD = 'border-border rounded-2xl border p-4 shadow-[var(--shadow-card)]'
const LABEL = 'text-muted-foreground text-xs font-medium tracking-wide uppercase'
const AMOUNT = 'font-display money-num mt-1 text-3xl leading-none font-extrabold'

/**
 * Sales booked and money received are different questions: an order placed today can be paid
 * tomorrow, so the two totals are not expected to match.
 */
export function MoneyTodayCards({ data }: { data: BusinessOverviewResponse }) {
  const { t } = useTranslation()
  const { kpis, moneyReceived: money } = data
  const up = Number(kpis.salesChangeAmount) >= 0

  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
      <Card className={CARD} data-testid="sales-booked">
        <h2 className={LABEL}>{t('overview.salesBookedToday')}</h2>
        <p className={AMOUNT}>{formatMoney(kpis.todaySales)}</p>
        <div className="mt-1.5 flex items-center gap-1 text-xs">
          {kpis.salesChangePercent !== null ? (
            <span
              className={`inline-flex items-center font-semibold ${up ? 'text-primary' : 'text-tomato'}`}
            >
              {up ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
              {up && '+'}
              {kpis.salesChangePercent}% {t('overview.vsYesterday')}
            </span>
          ) : (
            <span className="text-muted-foreground">
              {t('overview.yesterdayAmount', { amount: formatMoney(kpis.yesterdaySales) })}
            </span>
          )}
        </div>
        <p className="text-muted-foreground mt-2 text-sm">{t('overview.salesBookedHint')}</p>
      </Card>

      {/* Missing only while an older server is still running during an update. */}
      {money && (
        <Card className={CARD} data-testid="money-received">
          <h2 className={LABEL}>{t('overview.moneyReceivedToday')}</h2>
          <p className={`${AMOUNT} text-primary`}>{formatMoney(money.total)}</p>
          <p className="text-muted-foreground mt-2 text-sm">{t('overview.moneyReceivedHint')}</p>
          <dl className="mt-3 space-y-1.5 text-sm">
            <Row label={t('overview.receivedShopCash')} value={money.shopCash} />
            <Row label={t('overview.receivedShopUpi')} value={money.shopUpi} />
            <Row label={t('overview.receivedRiderCash')} value={money.riderCash} />
            <Row label={t('overview.receivedRiderUpi')} value={money.riderUpi} />
            <Row label={t('overview.receivedOnline')} value={money.online} />
          </dl>
          <dl className="mt-3 space-y-1.5 border-t pt-3 text-sm">
            <Row label={t('overview.refundedToday')} value={money.refunded} />
            <Row label={t('overview.cashWithRiders')} value={data.financials.codPendingSettlement} />
          </dl>
        </Card>
      )}
    </div>
  )
}

function Row({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="money-num font-semibold">{formatMoney(value)}</dd>
    </div>
  )
}
