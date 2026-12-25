import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { KeyRound } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { FormMessage } from '@/components/FormMessage'
import { Panel } from '@/components/Panel'
import { toApiError } from '@/lib/api'
import { fmtDateTime } from '@/lib/dates'
import { useIssueDeliveryCode } from '../hooks'

/** Shown while an order is out for delivery: the customer reveals the code and reads it to the rider. */
export function DeliveryCodeCard({ orderId }: { orderId: number | string }) {
  const { t } = useTranslation()
  const issue = useIssueDeliveryCode()
  const [code, setCode] = useState<{ otp: string; expiresAt: string } | null>(null)
  const [error, setError] = useState<string | null>(null)

  const reveal = () => {
    setError(null)
    issue.mutate(orderId, {
      onSuccess: (res) => setCode({ otp: res.otp, expiresAt: res.expiresAt }),
      onError: (err) => setError(toApiError(err).message),
    })
  }

  return (
    <Panel
      title={t('orders.deliveryCodeTitle')}
      icon={<KeyRound className="text-primary" aria-hidden />}
      description={t('orders.deliveryCodeHint')}
    >
      {code && (
        <div>
          <p className="font-mono text-3xl font-bold tracking-[0.3em]" aria-live="polite">
            {code.otp}
          </p>
          <p className="text-muted-foreground text-xs">
            {t('orders.deliveryCodeExpires', { time: fmtDateTime(code.expiresAt) })}
          </p>
        </div>
      )}
      {error && <FormMessage tone="error">{error}</FormMessage>}
      <Button
        variant={code ? 'outline' : 'default'}
        className="self-start max-sm:w-full"
        onClick={reveal}
        loading={issue.isPending}
      >
        {code ? t('orders.deliveryCodeRefresh') : t('orders.deliveryCodeShow')}
      </Button>
    </Panel>
  )
}
