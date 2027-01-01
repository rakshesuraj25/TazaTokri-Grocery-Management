import { useTranslation } from 'react-i18next'
import { ChevronRight, Package, Truck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { StatusBadge } from '@/components/StatusBadge'
import { deliveryWhen } from '@/features/settings/deliveryDay'
import { cn } from '@/lib/utils'
import { isRunning, stepOf } from '../runningOrder'
import type { OrderResponse } from '../types'
import { useOrderLiveUpdates } from '../useOrderLiveUpdates'

/** At the top of the shop while an order is under way: how far it is, moving on by itself. One tap opens it. */
export function RunningOrder({ orders }: { orders: OrderResponse[] }) {
  const { t } = useTranslation()
  const running = orders.filter(isRunning).sort((a, b) => stepOf(b) - stepOf(a))
  useOrderLiveUpdates('customer', running.length > 0)

  const [order] = running
  if (!order) return null
  const step = stepOf(order)
  const Icon = order.status === 'OUT_FOR_DELIVERY' ? Truck : Package
  return (
    <Link
      to={`/shop/orders/${order.id}`}
      data-testid="running-order"
      className="bg-sage border-primary/30 hover:border-primary/60 flex min-h-14 items-center gap-3 rounded-xl border px-3.5 py-2.5 transition-colors"
    >
      <span className="bg-primary text-primary-foreground flex size-9 shrink-0 items-center justify-center rounded-full">
        <Icon className={cn('size-4.5', step === 4 && 'animate-bob')} aria-hidden />
      </span>
      <span className="min-w-0 flex-1 space-y-1.5">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-sm font-semibold">{t('orders.running', { id: order.id })}</span>
          <StatusBadge kind="order" status={order.status} />
          {order.deliveryFrom && (
            <span className="text-muted-foreground text-xs">{deliveryWhen(order, t)}</span>
          )}
          {running.length > 1 && (
            <span className="text-muted-foreground text-xs">
              {t('orders.runningMore', { count: running.length - 1 })}
            </span>
          )}
        </span>
        {order.status === 'OUT_FOR_DELIVERY' && (
          <span className="text-primary block text-sm font-semibold">
            {t('orders.runningCode')}
          </span>
        )}
        <span className="flex max-w-md gap-1" aria-hidden>
          {[1, 2, 3, 4, 5].map((n) => (
            <span
              key={n}
              className={cn('h-1 flex-1 rounded-full', n <= step ? 'bg-primary' : 'bg-primary/20')}
            />
          ))}
        </span>
      </span>
      <ChevronRight className="text-muted-foreground size-4 shrink-0" aria-hidden />
    </Link>
  )
}
