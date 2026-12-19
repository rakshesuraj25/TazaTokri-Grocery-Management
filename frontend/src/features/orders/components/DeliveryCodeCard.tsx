import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { KeyRound } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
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
    <Card className="space-y-3 p-4">
      <div className="flex items-center gap-2 font-semibold">
        <KeyRound className="size-4" aria-hidden />
        {t('orders.deliveryCodeTitle', { defaultValue: 'Delivery code' })}
      </div>
      <p className="text-muted-foreground text-sm">
        {t('orders.deliveryCodeHint', {
          defaultValue: 'Share this code with the rider only when your order reaches you.',
        })}
      </p>
      {code && (
        <div>
          <p className="font-mono text-3xl font-bold tracking-[0.3em]" aria-live="polite">
            {code.otp}
          </p>
          <p className="text-muted-foreground text-xs">
            {t('orders.deliveryCodeExpires', {
              time: fmtDateTime(code.expiresAt),
              defaultValue: `Valid until ${fmtDateTime(code.expiresAt)}`,
            })}
          </p>
        </div>
      )}
      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
      <Button variant="outline" onClick={reveal} loading={issue.isPending}>
        {code
          ? t('orders.deliveryCodeRefresh', { defaultValue: 'Get a new code' })
          : t('orders.deliveryCodeShow', { defaultValue: 'Show delivery code' })}
      </Button>
    </Card>
  )
}
