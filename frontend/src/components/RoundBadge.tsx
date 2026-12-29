import { AlarmClock, CalendarDays, Moon, Sunrise } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { hoursText } from '@/features/settings/deliveryDay'
import { addDaysIST, fmtDayMonth, todayIST } from '@/lib/dates'

interface RoundBadgeProps {
  from?: string | null
  to?: string | null
  /** Day of delivery. Shown when it is not today; red when it is over and the order is still open. */
  day?: string
  isOpen?: boolean
}

/** When an order is promised: its day (if not today) and the morning or evening round with its hours. */
export function RoundBadge({ from, to, day, isOpen = true }: RoundBadgeProps) {
  const { t } = useTranslation()
  const today = todayIST()
  const isLate = Boolean(day && day < today && isOpen)
  const hours = from && to ? hoursText(from, to, t) : ''
  const dayText =
    !day || day === today
      ? ''
      : isLate
        ? t('common.lateSince', { day: fmtDayMonth(day) })
        : day === addDaysIST(today, 1)
          ? t('staff.orders.tomorrow')
          : fmtDayMonth(day)
  if (!hours && !dayText) return null
  const Icon = isLate ? AlarmClock : !from ? CalendarDays : from < '12:00' ? Sunrise : Moon
  return (
    <Badge
      variant={isLate ? 'destructive' : 'secondary'}
      className="gap-1"
      data-testid="round-badge"
    >
      <Icon className="size-3" aria-hidden />
      {[dayText, hours].filter(Boolean).join(', ')}
    </Badge>
  )
}
