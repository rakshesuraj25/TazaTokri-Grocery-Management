import { useTranslation } from 'react-i18next'
import { Bike, Check, Clock, XCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { OrderStatus } from '../types'

const HAPPY_STEPS: OrderStatus[] = [
  'PLACED',
  'CONFIRMED',
  'PACKED',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
]

/** How far the order has come: five dots on a line, the ones behind us filled. */
export function OrderStatusStepper({ status }: { status: OrderStatus }) {
  const { t } = useTranslation()

  if (status === 'CANCELLED') {
    return (
      <p
        data-testid="order-stepper-cancelled"
        className="bg-tomato-light text-tomato flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold"
      >
        <XCircle className="size-4.5 shrink-0" aria-hidden />
        {t('orders.status.CANCELLED')}
      </p>
    )
  }

  const activeIdx = HAPPY_STEPS.indexOf(status)

  return (
    <div className="space-y-3" data-testid="order-status-stepper">
      {status === 'PENDING_PAYMENT' && (
        <p className="bg-turmeric-light text-turmeric-foreground flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold">
          <Clock className="size-4 shrink-0" aria-hidden />
          {t('orders.status.PENDING_PAYMENT')}
        </p>
      )}

      <ol className="isolate grid grid-cols-5">
        {HAPPY_STEPS.map((step, idx) => {
          const completed = activeIdx >= idx
          const current = activeIdx === idx
          return (
            <li
              key={step}
              aria-current={current ? 'step' : undefined}
              className="relative flex flex-col items-center px-0.5 text-center"
            >
              {idx > 0 && (
                <span
                  aria-hidden
                  className={cn(
                    'absolute top-3 right-1/2 h-0.5 w-full',
                    completed ? 'bg-primary' : 'bg-border',
                  )}
                />
              )}
              {step === 'DELIVERED' && status === 'OUT_FOR_DELIVERY' && (
                <span
                  aria-hidden
                  data-testid="order-on-the-way"
                  className="absolute -top-2 right-1/2 h-5 w-full px-3.5 motion-reduce:hidden"
                >
                  <span className="relative block h-full">
                    <Bike className="animate-ride text-primary absolute top-0 size-5" />
                  </span>
                </span>
              )}
              <span
                className={cn(
                  'relative z-1 flex size-6.5 items-center justify-center rounded-full border text-xs font-bold',
                  completed
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-card text-muted-foreground border-border',
                  current && (status === 'DELIVERED' ? 'ring-primary/25 ring-4' : 'animate-halo'),
                )}
              >
                {completed ? <Check className="size-3.5" aria-hidden /> : idx + 1}
              </span>
              <span
                className={cn(
                  'mt-1.5 text-xs leading-tight break-words hyphens-auto',
                  completed ? 'text-foreground font-semibold' : 'text-muted-foreground',
                )}
              >
                {t(`orders.status.${step}`)}
              </span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
