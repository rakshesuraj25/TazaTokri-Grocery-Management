import { useTranslation } from 'react-i18next'
import { TriangleAlert } from 'lucide-react'
import { toast } from 'sonner'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { Panel } from '@/components/Panel'
import { Button } from '@/components/ui/button'
import { toApiError } from '@/lib/api'
import { useFailedRefunds, useRetryRefund } from '../hooks'

/** Shown only when the refund job has given up on a refund. */
export function FailedRefundsCard() {
  const { t } = useTranslation()
  const { data } = useFailedRefunds()
  const retry = useRetryRefund()

  if (!Array.isArray(data) || data.length === 0) return null

  return (
    <Panel
      title={t('payments.failedRefundsTitle')}
      description={t('payments.failedRefundsHint')}
      icon={<TriangleAlert className="text-destructive" aria-hidden />}
      className="border-destructive"
    >
      <ul className="divide-border divide-y">
        {data.map((r) => (
          <li
            key={r.id}
            className="flex flex-wrap items-center justify-between gap-2 py-2 last:pb-0"
          >
            <div className="min-w-0">
              <p className="font-semibold">
                {t('payments.refundOrder', { id: r.orderId })} · <MoneyDisplay value={r.amount} />
              </p>
              {r.lastError && (
                <p className="text-muted-foreground text-xs break-words">{r.lastError}</p>
              )}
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
          </li>
        ))}
      </ul>
    </Panel>
  )
}
