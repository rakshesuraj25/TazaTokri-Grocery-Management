import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { translatePaymentStatus } from '@/lib/i18nFormatters'
import type { PurchasePaymentStatus, PurchaseResponse } from '../types'

const LOOK: Record<PurchasePaymentStatus, 'success' | 'warning' | 'destructive' | 'outline'> = {
  PAID: 'success',
  PARTIAL: 'warning',
  UNPAID: 'outline',
  CANCELLED: 'destructive',
}

/** Whether the supplier has been paid for this purchase, or that the purchase was cancelled. */
export function PurchaseStatusBadge({
  purchase,
}: {
  purchase: Pick<PurchaseResponse, 'status' | 'paymentStatus'>
}) {
  const { t } = useTranslation()
  const status = purchase.status === 'CANCELLED' ? 'CANCELLED' : purchase.paymentStatus
  if (!status) return null
  return (
    <Badge variant={LOOK[status]}>
      {translatePaymentStatus(status === 'PARTIAL' ? 'PARTIALLY_PAID' : status, t)}
    </Badge>
  )
}
