import { useTranslation } from 'react-i18next'
import { KeyRound } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { FormMessage } from '@/components/FormMessage'
import { Panel } from '@/components/Panel'
import { toApiError } from '@/lib/api'
import { fmtTime } from '@/lib/dates'
import { useDeliveryCode, useNewDeliveryCode } from '../hooks'

/** While an order is out for delivery its code stands here by itself; the customer reads it to the rider. */
export function DeliveryCodeCard({ orderId }: { orderId: number | string }) {
  const { t } = useTranslation()
  const { data: code, error, isPending, isFetching, refetch } = useDeliveryCode(orderId)
  const another = useNewDeliveryCode(orderId)
  const problem = another.error ?? error
  const checked = problem !== null && /already verified/i.test(toApiError(problem).said ?? '')

  return (
    <Panel
      title={t('orders.deliveryCodeTitle')}
      icon={<KeyRound className="text-primary" aria-hidden />}
      description={checked ? undefined : t('orders.deliveryCodeHint')}
    >
      {checked ? (
        <FormMessage tone="success">{t('orders.deliveryCodeChecked')}</FormMessage>
      ) : (
        <>
          {code && (
            <div className="bg-sage rounded-xl px-3 py-4 text-center">
              <p
                data-testid="delivery-code"
                aria-live="polite"
                aria-label={code.otp.split('').join(' ')}
                className="text-primary [text-indent:0.2em] font-mono text-4xl font-bold tracking-[0.2em] min-[22rem]:text-5xl"
              >
                {code.otp}
              </p>
              <p className="text-muted-foreground mt-1.5 text-xs">
                {t('orders.deliveryCodeExpires', { time: fmtTime(code.expiresAt) })}
              </p>
            </div>
          )}
          {isPending && <div className="skeleton h-24 rounded-xl" aria-hidden />}
          {problem && !code && (
            <FormMessage tone="error">{toApiError(problem).message}</FormMessage>
          )}
          {another.error && code && (
            <FormMessage tone="error">{toApiError(another.error).message}</FormMessage>
          )}
          {!isPending && (
            <Button
              variant={code ? 'ghost' : 'default'}
              size={code ? 'sm' : 'default'}
              className="self-start max-sm:w-full"
              onClick={() => (code ? another.mutate() : void refetch())}
              loading={another.isPending || (!code && isFetching)}
            >
              {code ? t('orders.deliveryCodeRefresh') : t('orders.deliveryCodeShow')}
            </Button>
          )}
        </>
      )}
    </Panel>
  )
}
