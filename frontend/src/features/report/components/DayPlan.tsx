import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import {
  Calculator,
  Check,
  ChevronRight,
  IndianRupee,
  ListChecks,
  Package,
  ShoppingBag,
} from 'lucide-react'
import { Panel } from '@/components/Panel'
import { useDailyPrices } from '@/features/pricing/dailyPrices'
import { useDayPart } from '@/hooks/useDayPart'
import { todayIST } from '@/lib/dates'
import type { DayPart } from '@/lib/dayPart'
import { cn } from '@/lib/utils'
import { useDailyCashTally } from '../cashClosingApi'
import type { BusinessOverviewResponse } from '../overviewApi'

type JobKey = 'prices' | 'orders' | 'buy' | 'cash'

/** What usually comes next at this time of day. */
const NOW: Record<DayPart, JobKey> = {
  morning: 'prices',
  afternoon: 'buy',
  evening: 'cash',
  night: 'cash',
}

interface Job {
  key: JobKey
  icon: ReactNode
  to: string
  text: string
  isDone: boolean
}

/** The owner's day in four steps, in the order of a shop day: what is done, what is open, what comes now. */
export function DayPlan({ data }: { data: BusinessOverviewResponse }) {
  const { t } = useTranslation()
  const part = useDayPart()
  const daily = useDailyPrices()
  const cash = useDailyCashTally(todayIST())

  const toCheck = (daily.data?.lines ?? []).filter(
    (line) => line.bigChange || line.currentPrice == null || line.reason === 'BELOW_COST',
  ).length
  const toPack = data.orderStatus.pendingConfirmation + data.orderStatus.confirmed
  const toBuy = data.inventoryAlerts.length
  const isClosed = cash.data?.status === 'CLOSED'

  const jobs: Job[] = [
    {
      key: 'prices',
      icon: <IndianRupee aria-hidden />,
      to: '/staff/quick-entry?for=prices',
      text: toCheck > 0 ? t('dayPlan.toCheck', { count: toCheck }) : t('dayPlan.pricesOk'),
      isDone: daily.isSuccess && toCheck === 0,
    },
    {
      key: 'orders',
      icon: <Package aria-hidden />,
      to: '/staff/orders',
      text: toPack > 0 ? t('dayPlan.toPack', { count: toPack }) : t('dayPlan.ordersOk'),
      isDone: toPack === 0,
    },
    {
      key: 'buy',
      icon: <ShoppingBag aria-hidden />,
      to: '/staff/buy-list',
      text: toBuy > 0 ? t('dayPlan.toBuy', { count: toBuy }) : t('dayPlan.buyOk'),
      isDone: toBuy === 0,
    },
    {
      key: 'cash',
      icon: <Calculator aria-hidden />,
      to: '/staff/cash-closing',
      text: t(isClosed ? 'dayPlan.cashOk' : 'dayPlan.cashOpen'),
      isDone: isClosed,
    },
  ]
  // Customers wait for their orders, so those come first whatever the time is.
  const now = toPack > 0 ? 'orders' : NOW[part]

  return (
    <Panel
      title={t('dayPlan.title')}
      icon={<ListChecks className="text-primary" aria-hidden />}
      data-testid="day-plan"
    >
      <ol className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {jobs.map((job) => {
          const isNow = job.key === now && !job.isDone
          return (
            <li key={job.key} className="min-w-0">
              <Link
                to={job.to}
                aria-current={isNow ? 'step' : undefined}
                className={cn(
                  'card-press flex h-full min-h-14 items-center gap-3 rounded-xl border px-3 py-2 transition-colors',
                  isNow
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-surface-subtle hover:border-primary/50',
                )}
              >
                <span
                  className={cn(
                    'flex size-9 shrink-0 items-center justify-center rounded-full [&_svg]:size-4.5',
                    isNow
                      ? 'bg-primary-foreground/20'
                      : job.isDone
                        ? 'bg-sage text-primary'
                        : 'bg-turmeric-light text-turmeric-foreground',
                  )}
                >
                  {job.isDone ? <Check aria-hidden /> : job.icon}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm leading-tight font-bold break-words">
                    {t(`dayPlan.${job.key}`)}
                  </span>
                  <span
                    className={cn(
                      'block text-xs leading-snug break-words',
                      !isNow && 'text-muted-foreground',
                    )}
                  >
                    {job.text}
                  </span>
                </span>
                <ChevronRight className="size-4 shrink-0 opacity-70" aria-hidden />
              </Link>
            </li>
          )
        })}
      </ol>
    </Panel>
  )
}
