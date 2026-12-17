import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { toApiError } from '@/lib/api'
import { useManualOtpOverride } from '../hooks'

/** Shop (OWNER/STAFF) approval to complete a delivery when the customer cannot give the code. */
export function ApproveWithoutCode({ orderId }: { orderId: number | string }) {
  const { t } = useTranslation()
  const override = useManualOtpOverride()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')

  if (!open) {
    return (
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="h-7 rounded-full px-2.5 text-xs"
        onClick={() => setOpen(true)}
      >
        <ShieldCheck className="size-3.5" aria-hidden />
        {t('delivery.approveWithoutCode')}
      </Button>
    )
  }

  const submit = () => {
    override.mutate(
      { orderId, reason: reason.trim() },
      {
        onSuccess: () => {
          toast.success(t('delivery.approved'))
          setOpen(false)
        },
        onError: (err) => toast.error(toApiError(err).message),
      },
    )
  }

  return (
    <div className="flex w-full items-center gap-1.5">
      <Input
        autoFocus
        aria-label={t('delivery.approveReason')}
        placeholder={t('delivery.approveReason')}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        className="h-8 text-xs"
      />
      <Button
        type="button"
        size="sm"
        disabled={reason.trim().length < 10}
        loading={override.isPending}
        onClick={submit}
      >
        {t('delivery.approveConfirm')}
      </Button>
    </div>
  )
}
