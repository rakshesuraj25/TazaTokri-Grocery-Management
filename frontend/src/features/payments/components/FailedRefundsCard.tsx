import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { toApiError } from '@/lib/api'
import { useFailedRefunds, useRetryRefund } from '../hooks'

/** Shown only when the refund job has given up on a refund. */
export function FailedRefundsCard() {
  const { t } = useTranslation()
  const { data } = useFailedRefunds()
  const retry = useRetryRefund()

  if (!Array.isArray(data) || data.length === 0) return null

  return (
    <Card className="border-destructive">
      <CardHeader>
        <CardTitle className="text-base">{t('payments.failedRefundsTitle')}</CardTitle>
        <p className="text-muted-foreground text-sm">{t('payments.failedRefundsHint')}</p>
      </CardHeader>
      <CardContent className="divide-border divide-y">
        {data.map((r) => (
          <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <div>
              <p className="font-semibold">
                {t('payments.refundOrder', { id: r.orderId })} · <MoneyDisplay value={r.amount} />
              </p>
              {r.lastError && <p className="text-muted-foreground text-xs">{r.lastError}</p>}
            </div>
            <Button
              size="sm"
              variant="outline"
              loading={retry.isPending && retry.variables === r.id}
              onClick={() =>
                retry.mutate(r.id, {
                  onSuccess: () => toast.success(t('payments.retryQueued')),
                  onError: (err) => toast.error(toApiError(err).message),
                })
              }
            >
              {t('payments.retryRefund')}
            </Button>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
