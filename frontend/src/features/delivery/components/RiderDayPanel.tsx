import { useTranslation } from 'react-i18next'
import { CheckCircle2, Wallet, XCircle } from 'lucide-react'
import { Panel } from '@/components/Panel'
import { fmtTime } from '@/lib/dates'
import { dec, formatMoney } from '@/lib/money'
import type { RiderDay } from '../types'

/** The rider's own day: the cash to give the shop, and every finished delivery to check it against. */
export function RiderDayPanel({ day }: { day: RiderDay }) {
  const { t } = useTranslation()
  const finished = day.finished ?? []
  return (
    <Panel
      title={t('delivery.dayTitle')}
      icon={<Wallet className="text-primary" aria-hidden />}
      description={t('delivery.dayCounts', {
        delivered: day.deliveredToday,
        failed: day.failedToday,
      })}
      className="lg:sticky lg:top-18"
      data-testid="rider-day-card"
    >
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-muted-foreground">{t('delivery.dayCashToday')}</span>
        <span className="money-num font-semibold">{formatMoney(day.cashCollectedToday)}</span>
      </div>
      <div className="bg-turmeric-light text-turmeric-foreground flex flex-wrap items-baseline justify-between gap-x-3 rounded-lg px-3 py-2.5">
        <span className="text-sm font-semibold">{t('delivery.dayHandOver')}</span>
        <span
          className="money-num font-display text-xl font-extrabold"
          data-testid="rider-hand-over"
        >
          {formatMoney(day.cashToHandOver)}
        </span>
      </div>
      <p className="text-muted-foreground text-xs">{t('delivery.dayHandOverHint')}</p>

      {finished.length > 0 && (
        <div className="border-t pt-3">
          <h3 className="mb-1 text-sm font-bold">{t('delivery.finishedToday')}</h3>
          <ul className="divide-border/70 divide-y text-sm" data-testid="rider-finished">
            {finished.map((drop) => (
              <li
                key={`${drop.orderId}-${drop.finishedAt}`}
                className="flex items-start gap-2 py-2"
              >
                {drop.delivered ? (
                  <CheckCircle2 className="text-primary mt-0.5 size-4 shrink-0" aria-hidden />
                ) : (
                  <XCircle className="text-tomato mt-0.5 size-4 shrink-0" aria-hidden />
                )}
                <span className="min-w-0 flex-1">
                  <span className="font-semibold">#{drop.orderId}</span>{' '}
                  <span className="text-muted-foreground">{fmtTime(drop.finishedAt)}</span>
                  {!drop.delivered && (
                    <span className="text-tomato block text-xs break-words">
                      {drop.failureReason || t('delivery.status.FAILED')}
                    </span>
                  )}
                </span>
                {drop.delivered && (
                  <span className="money-num shrink-0 font-semibold">
                    {dec(drop.cash).gt(0) ? (
                      formatMoney(drop.cash)
                    ) : (
                      <span className="text-muted-foreground font-medium">
                        {t('delivery.noCash')}
                      </span>
                    )}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Panel>
  )
}
