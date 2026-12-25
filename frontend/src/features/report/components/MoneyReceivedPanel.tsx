import { Banknote } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Panel } from '@/components/Panel'
import { formatMoney } from '@/lib/money'
import type { BusinessOverviewResponse } from '../overviewApi'

/**
 * Where today's money came from. Sales booked and money received are different questions: an order placed
 * today can be paid tomorrow, so this total is not expected to match the sales figure.
 */
export function MoneyReceivedPanel({ data }: { data: BusinessOverviewResponse }) {
  const { t } = useTranslation()
  const money = data.moneyReceived
  // Missing only while an older server is still running during an update.
  if (!money) return null

  return (
    <Panel
      title={t('overview.moneyReceivedToday')}
      icon={<Banknote className="text-primary" aria-hidden />}
      description={t('overview.moneyReceivedHint')}
      data-testid="money-received"
    >
      <dl className="space-y-2 text-sm">
        <Row label={t('overview.receivedShopCash')} value={money.shopCash} />
        <Row label={t('overview.receivedShopUpi')} value={money.shopUpi} />
        <Row label={t('overview.receivedRiderCash')} value={money.riderCash} />
        <Row label={t('overview.receivedRiderUpi')} value={money.riderUpi} />
        <Row label={t('overview.receivedOnline')} value={money.online} />
        <div className="flex items-baseline justify-between gap-3 border-t pt-2">
          <dt className="font-bold">{t('common.total')}</dt>
          <dd className="money-num text-primary font-display text-lg font-extrabold">
            {formatMoney(money.total)}
          </dd>
        </div>
      </dl>
      <dl className="mt-auto space-y-2 border-t pt-3 text-sm">
        <Row label={t('overview.refundedToday')} value={money.refunded} />
        <Row label={t('overview.cashWithRiders')} value={data.financials.codPendingSettlement} />
      </dl>
    </Panel>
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
