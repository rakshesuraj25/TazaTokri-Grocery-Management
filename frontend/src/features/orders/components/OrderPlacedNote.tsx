import { useTranslation } from 'react-i18next'
import { WarliStep } from '@/components/brand/WarliStep'
import { Zari } from '@/components/brand/Zari'
import { useAuthStore } from '@/features/auth/store'
import { hoursText } from '@/features/settings/deliveryDay'
import { addDaysIST, fmtDayMonth, todayIST } from '@/lib/dates'
import type { OrderResponse } from '../types'

/** Shown once, right after ordering: a tick that draws itself, a thank you, and in big letters when it comes. */
export function OrderPlacedNote({
  order,
  paid,
}: {
  order: Pick<OrderResponse, 'deliveryDate' | 'deliveryFrom' | 'deliveryTo'>
  paid: boolean
}) {
  const { t } = useTranslation()
  const name = useAuthStore((s) => s.user?.fullName)
    ?.trim()
    .split(/\s+/)[0]
  const today = todayIST()
  const day = fmtDayMonth(order.deliveryDate)
  const when =
    order.deliveryDate === today
      ? t('orders.comesToday')
      : order.deliveryDate === addDaysIST(today, 1)
        ? t('orders.comesTomorrow', { day })
        : day
  return (
    <div
      role="status"
      data-testid="order-placed"
      className="dark on-green bg-background text-foreground relative mb-7 rounded-xl p-4 sm:p-6"
    >
      <div className="flex items-start gap-3">
        <span className="animate-pop bg-primary text-primary-foreground flex size-11 shrink-0 items-center justify-center rounded-full">
          <svg viewBox="0 0 24 24" className="size-6" fill="none" aria-hidden>
            <path
              d="M5 12.5l4.5 4.5L19 7.5"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="24"
              className="animate-tick"
            />
          </svg>
        </span>
        <div className="min-w-0">
          <p className="text-lg leading-tight font-bold">
            {name ? t('orders.thanksName', { name }) : t('orders.thanks')}
          </p>
          <p className="text-foreground/85 text-sm">
            {t(paid ? 'orders.thanksHint' : 'orders.thanksPay')}
          </p>
        </div>
      </div>
      <div className="mt-4 flex items-end justify-between gap-3">
        <p className="text-primary min-w-0">
          <span className="font-display block text-3xl leading-tight sm:text-4xl">{when}</span>
          <span className="block text-lg font-bold">
            {hoursText(order.deliveryFrom, order.deliveryTo, t)}
          </span>
        </p>
        <WarliStep kind="ghar" className="h-20 shrink-0 max-[360px]:hidden sm:h-24" />
      </div>
      <Zari className="rounded-b-xl" />
    </div>
  )
}
