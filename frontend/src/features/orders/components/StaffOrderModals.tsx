import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Bike, Truck } from 'lucide-react'
import { toast } from 'sonner'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { useAssignDelivery, useDeliveryPeople, useOrderDeliveries } from '@/features/delivery/hooks'
import { fmtDateTime } from '@/lib/dates'
import { translateDeliveryStatus } from '@/lib/i18nFormatters'
import { toApiError } from '@/lib/api'
import { cn } from '@/lib/utils'
import { useCancelStaffOrder } from '../hooks'
import type { OrderResponse } from '../types'

export { PackOrderDialog } from './PackOrderDialog'

interface AssignDeliveryDialogProps {
  order: OrderResponse | null
  onClose: () => void
}

export function AssignDeliveryDialog({ order, onClose }: AssignDeliveryDialogProps) {
  const { t } = useTranslation()
  const people = useDeliveryPeople()
  const attempts = useOrderDeliveries(order?.id)
  const assign = useAssignDelivery()
  const [selectedPersonId, setSelectedPersonId] = useState<string>('')
  const [serverError, setServerError] = useState<string | null>(null)

  // With one rider there is nothing to choose.
  const onlyRider = people.data?.length === 1 ? String(people.data[0]!.id) : ''
  useEffect(() => {
    setSelectedPersonId(onlyRider)
    setServerError(null)
  }, [order, onlyRider])

  const handleAssign = () => {
    if (!order || !selectedPersonId) return
    setServerError(null)
    assign.mutate(
      { orderId: order.id, deliveryUserId: selectedPersonId },
      {
        onSuccess: () => {
          const rider = people.data?.find((p) => String(p.id) === selectedPersonId)
          toast.success(t('staff.orders.nowWith', { id: order.id, name: rider?.fullName }))
          onClose()
        },
        onError: (err) => setServerError(toApiError(err).message),
      },
    )
  }

  return (
    <Dialog open={Boolean(order)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        {order && (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Truck className="text-primary size-5" />
                {t('staff.orders.assign')} — #{order.id}
              </DialogTitle>
            </DialogHeader>

            {serverError && (
              <p role="alert" className="bg-tomato-light text-tomato rounded-lg p-3 text-sm">
                {serverError}
              </p>
            )}

            <div className="space-y-1.5">
              <p id="assign-person" className="text-sm font-semibold">
                {t('staff.orders.whoDelivers')}
              </p>
              {people.data?.length === 0 && (
                <p className="bg-turmeric-light text-turmeric-foreground rounded-lg p-3 text-sm">
                  {t('staff.orders.noRiders')}
                </p>
              )}
              <div
                role="radiogroup"
                aria-labelledby="assign-person"
                className="grid max-h-64 gap-2 overflow-y-auto sm:grid-cols-2"
              >
                {(people.data ?? []).map((p) => {
                  const isChosen = String(p.id) === selectedPersonId
                  return (
                    <button
                      key={String(p.id)}
                      type="button"
                      role="radio"
                      aria-checked={isChosen}
                      onClick={() => setSelectedPersonId(String(p.id))}
                      className={cn(
                        'flex min-h-14 items-center gap-3 rounded-xl border px-3 py-2 text-left',
                        isChosen ? 'border-primary bg-secondary ring-primary/30 ring-2' : 'bg-card',
                      )}
                    >
                      <Bike className="text-primary size-5 shrink-0" aria-hidden />
                      <span className="min-w-0">
                        <span className="block font-semibold break-words">{p.fullName}</span>
                        <span className="text-muted-foreground block text-xs">{p.phone}</span>
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            {(attempts.data ?? []).length > 0 && (
              <div className="space-y-1.5 rounded-xl border p-3 text-xs">
                <p className="font-semibold">{t('delivery.earlierTries')}</p>
                {(attempts.data ?? []).map((a) => (
                  <div key={String(a.id)} className="flex items-center justify-between">
                    <Badge variant="outline">{translateDeliveryStatus(a.status, t)}</Badge>
                    <span className="text-muted-foreground">
                      {a.failureReason ?? fmtDateTime(a.assignedAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <DialogFooter>
              <Button variant="outline" onClick={onClose}>
                {t('common.cancel')}
              </Button>
              <Button
                disabled={!selectedPersonId}
                loading={assign.isPending}
                onClick={handleAssign}
              >
                {t('staff.orders.assign')}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

interface CancelStaffOrderDialogProps {
  order: OrderResponse | null
  onClose: () => void
}

export function CancelStaffOrderDialog({ order, onClose }: CancelStaffOrderDialogProps) {
  const { t } = useTranslation()
  const cancelOrder = useCancelStaffOrder()
  const [reason, setReason] = useState('')
  const [serverError, setServerError] = useState<string | null>(null)

  const handleConfirm = () => {
    if (!order || reason.trim().length < 2) return
    setServerError(null)
    cancelOrder.mutate(
      { id: order.id, reason: reason.trim() },
      {
        onSuccess: () => {
          toast.success(t('orders.cancelSuccess'))
          setReason('')
          onClose()
        },
        onError: (err) => setServerError(toApiError(err).message),
      },
    )
  }

  return (
    <Dialog open={Boolean(order)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        {order && (
          <>
            <DialogHeader>
              <DialogTitle>
                {t('staff.orders.cancel')} — #{order.id}
              </DialogTitle>
            </DialogHeader>

            {serverError && (
              <p role="alert" className="bg-tomato-light text-tomato rounded-lg p-3 text-sm">
                {serverError}
              </p>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="staff-cancel-reason">{t('staff.orders.cancelReason')}</Label>
              <Input
                id="staff-cancel-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={onClose}>
                {t('common.back')}
              </Button>
              <Button
                variant="destructive"
                disabled={reason.trim().length < 2}
                loading={cancelOrder.isPending}
                onClick={handleConfirm}
              >
                {t('staff.orders.cancel')}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
