import { useTranslation } from 'react-i18next'
import { BellRing, Phone } from 'lucide-react'
import { Panel } from '@/components/Panel'
import { ShortList } from '@/components/ShortList'
import { Button } from '@/components/ui/button'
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
    <Panel
      title={t('quietRegulars.title')}
      description={t('quietRegulars.hint', { days: windowDays, min: minOrderDays })}
      icon={<BellRing className="text-primary" aria-hidden />}
      data-testid="quiet-regulars"
    >
      {customers.length === 0 ? (
        <p className="text-muted-foreground text-sm" data-testid="quiet-regulars-empty">
          {t('quietRegulars.empty')}
        </p>
      ) : (
        <ShortList
          items={customers}
          limit={4}
          className="grid grid-cols-1 gap-2 divide-y-0 sm:grid-cols-2 2xl:grid-cols-4"
        >
          {(c) => (
            <li
              key={c.customerId}
              className="flex min-w-0 items-center justify-between gap-3 rounded-lg border p-3"
              data-testid={`quiet-${c.customerId}`}
            >
              <span className="min-w-0">
                <span className="block font-semibold break-words">{c.fullName}</span>
                <span className="text-muted-foreground block text-xs">
                  {t('quietRegulars.usual', { count: c.usualGapDays })} ·{' '}
                  {t('quietRegulars.since', {
                    count: c.daysSinceLast,
                    date: fmtDate(c.lastOrderDate),
                  })}
                </span>
              </span>
              {c.phone && (
                <Button asChild variant="outline" size="icon" className="shrink-0">
                  <a
                    href={`tel:${c.phone}`}
                    aria-label={t('quietRegulars.call', { name: c.fullName })}
                  >
                    <Phone aria-hidden />
                  </a>
                </Button>
              )}
            </li>
          )}
        </ShortList>
      )}
    </Panel>
  )
}
