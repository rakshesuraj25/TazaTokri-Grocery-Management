import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { toApiError } from '@/lib/api'
import { useCancelSale } from '../hooks'
import type { SaleResponse } from '../types'

interface CancelSaleDialogProps {
  sale: SaleResponse | null
  onClose: () => void
}

/** Owner only: cancels a wrong bill after asking why. The bill stays on record, crossed out. */
export function CancelSaleDialog({ sale, onClose }: CancelSaleDialogProps) {
  const { t } = useTranslation()
  const cancelSale = useCancelSale()
  const [reason, setReason] = useState('')

  const close = () => {
    setReason('')
    onClose()
  }

  const submit = () => {
    if (!sale || !reason.trim() || cancelSale.isPending) return
    cancelSale.mutate(
      { id: sale.id, reason: reason.trim() },
      {
        onSuccess: () => {
          toast.success(t('staff.sale.cancelDone', { id: sale.id }))
          close()
        },
        onError: (err) => toast.error(toApiError(err).message),
      },
    )
  }

  return (
    <Dialog open={Boolean(sale)} onOpenChange={(open) => !open && close()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('staff.sale.cancelTitle', { id: sale?.id })}</DialogTitle>
          <DialogDescription>{t('staff.sale.cancelExplain')}</DialogDescription>
        </DialogHeader>
        {sale && (
          <p className="text-sm">
            {sale.items.length} {t('common.items')} ·{' '}
            <MoneyDisplay value={sale.totalAmount} className="font-bold" />
          </p>
        )}
        <div className="space-y-1">
          <Label htmlFor="cancel-sale-reason">{t('staff.sale.cancelReason')}</Label>
          <textarea
            id="cancel-sale-reason"
            className="border-input bg-card w-full rounded-lg border p-2"
            rows={2}
            maxLength={200}
            value={reason}
            placeholder={t('staff.sale.cancelReasonExample')}
            onChange={(e) => setReason(e.target.value)}
          />
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={close}>
            {t('staff.sale.cancelKeep')}
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={!reason.trim() || cancelSale.isPending}
            onClick={submit}
            data-testid="confirm-cancel-sale"
          >
            {t('staff.sale.cancelConfirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
