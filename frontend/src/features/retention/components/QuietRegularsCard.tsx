import { useTranslation } from 'react-i18next'
import { Phone } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { fmtDate } from '@/lib/dates'
import { useQuietRegulars } from '../api'

/**
 * Phase 5.4, owner: regular customers who are overdue compared with their own habit, with a call button.
 * Hidden if the list can't be loaded. Phone numbers are shown only here, to the owner.
 */
export function QuietRegularsCard() {
  const { t } = useTranslation()
  const query = useQuietRegulars()
  if (!query.data) return null
  const { customers, windowDays, minOrderDays } = query.data

  return (
    <Card className="space-y-3 p-4" data-testid="quiet-regulars">
      <div>
        <h2 className="text-base font-semibold">{t('quietRegulars.title')}</h2>
        <p className="text-muted-foreground text-sm">
          {t('quietRegulars.hint', { days: windowDays, min: minOrderDays })}
        </p>
      </div>
      {customers.length === 0 ? (
        <p className="text-muted-foreground text-sm" data-testid="quiet-regulars-empty">
          {t('quietRegulars.empty')}
        </p>
      ) : (
        <ul className="divide-border divide-y">
          {customers.map((c) => (
            <li
              key={c.customerId}
              className="flex min-w-0 items-center justify-between gap-3 py-2"
              data-testid={`quiet-${c.customerId}`}
            >
              <span className="min-w-0">
                <span className="block font-medium break-words">{c.fullName}</span>
                <span className="text-muted-foreground block text-xs">
                  {t('quietRegulars.usual', { count: c.usualGapDays })} ·{' '}
                  {t('quietRegulars.since', { count: c.daysSinceLast, date: fmtDate(c.lastOrderDate) })}
                </span>
              </span>
              {c.phone && (
                <a
                  href={`tel:${c.phone}`}
                  className="border-border inline-flex size-11 shrink-0 items-center justify-center rounded-full border"
                  aria-label={t('quietRegulars.call', { name: c.fullName })}
                >
                  <Phone className="size-5" aria-hidden />
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
