import { useTranslation } from 'react-i18next'
import { Check, MessageCircle, Package, Truck, XCircle } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EstimatedAmount, MoneyDisplay } from '@/components/MoneyDisplay'
import { StatusBadge } from '@/components/StatusBadge'
import { VegetableImage } from '@/components/VegetableImage'
import type { StaffCatalogItem } from '@/features/catalog/types'
import { useAuthStore } from '@/features/auth/store'
import { useTriggerOrderNotification } from '@/features/notifications/hooks'
import { mapOrderStatusToEvent } from '@/features/notifications/whatsappTemplates'
import { toApiError } from '@/lib/api'
import { fmtDate, fmtTime } from '@/lib/dates'
import {
  translateDeliveryStatus,
  translatePaymentMethod,
  translatePaymentStatus,
} from '@/lib/i18nFormatters'
import { formatAddressWithPincode } from '@/lib/address'
import { formatQtyWithUnit } from '@/lib/i18nFormatters'
import type { OrderResponse } from '../types'

interface StaffOrderCardProps {
  order: OrderResponse
  catalogById: Map<string, StaffCatalogItem>
  confirmPending: boolean
  onConfirm: (order: OrderResponse) => void
  onPack: (order: OrderResponse) => void
  onAssign: (order: OrderResponse) => void
  onCancel: (order: OrderResponse) => void
}

export function StaffOrderCard({
  order,
  catalogById,
  confirmPending,
  onConfirm,
  onPack,
  onAssign,
  onCancel,
}: StaffOrderCardProps) {
  const { t } = useTranslation()
  const triggerNotif = useTriggerOrderNotification()
  const activeRole = useAuthStore((s) => s.activeRole)
  const canCancelOrder =
    order.status === 'PENDING_PAYMENT' ||
    order.status === 'PLACED' ||
    order.status === 'CONFIRMED' ||
    (order.status === 'PACKED' && activeRole === 'OWNER')

  const handleWhatsAppUpdate = () => {
    const eventType = mapOrderStatusToEvent(order.status)
    triggerNotif.mutate(
      { orderId: order.id, eventType },
      {
        onSuccess: (res) => {
          if (!res.customerOptedIn) {
            toast.info(
              t('notifications.customerNotOptedInNotice', {
                defaultValue: 'Customer has not opted in to automated WhatsApp alerts.',
              }),
            )
            return
          }
          if (res.alreadyNotified) {
            toast.info(
              t('notifications.alreadyNotifiedNotice', {
                defaultValue: 'This order status update was already recorded.',
              }),
            )
          }
          window.open(res.waMeUrl, '_blank', 'noopener,noreferrer')
        },
        onError: (err) => toast.error(toApiError(err).message),
      },
    )
  }

  return (
    <Card className="border-border space-y-3 rounded-2xl p-4 shadow-[var(--shadow-card)]">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-lg font-bold">#{order.id}</h2>
            {order.dailyToken && (
              <Badge variant="secondary" className="font-mono font-bold">
                {t('orders.tokenPrefix', { token: order.dailyToken })}
              </Badge>
            )}
            <StatusBadge kind="order" status={order.status} />
            {order.paymentStatus && (
              <Badge variant="outline">
                {t('orders.payPrefix')} {translatePaymentStatus(order.paymentStatus, t)}
              </Badge>
            )}
            {order.deliveryStatus && (
              <Badge variant="outline">
                {t('orders.deliveryPrefix')} {translateDeliveryStatus(order.deliveryStatus, t)}
              </Badge>
            )}
            <Badge variant="outline">{translatePaymentMethod(order.paymentMethod, t)}</Badge>
          </div>
          <p className="text-muted-foreground mt-0.5 text-xs">
            {formatAddressWithPincode(order.deliveryAddress, order.deliveryPincode)} ·{' '}
            {fmtDate(order.deliveryDate)} · {fmtTime(order.createdAt)}
          </p>
        </div>

        <div className="text-right">
          {order.finalTotal !== null ? (
            <div>
              <span className="text-muted-foreground block text-xs">
                {t('orders.finalBill')}
              </span>
              <MoneyDisplay
                value={order.finalTotal}
                className="font-display text-primary text-lg font-extrabold"
              />
            </div>
          ) : (
            <EstimatedAmount
              value={order.estimatedTotal}
              className="font-display text-primary text-lg font-extrabold"
            />
          )}
        </div>
      </div>

      {order.items.length > 0 && (
        <ul className="border-border/70 grid gap-2.5 border-t pt-3 text-xs sm:grid-cols-2">
          {order.items.map((item) => {
            const meta = catalogById.get(String(item.vegetableId))
            return (
              <li
                key={String(item.vegetableId)}
                className="flex items-center gap-2.5 font-medium"
              >
                <VegetableImage
                  nameEn={item.vegetableName}
                  imageUrl={meta?.imageUrl}
                  category={meta?.category}
                  size="xs"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{item.vegetableName}</p>
                  <p className="text-muted-foreground">
                    {item.actualQuantity !== null
                      ? t('staff.orders.packedVsOrdered', {
                          actual: formatQtyWithUnit(item.actualQuantity, item.baseUnit, t),
                          ordered: formatQtyWithUnit(item.quantity, item.baseUnit, t),
                          defaultValue: '{{actual}} packed (ordered {{ordered}})',
                        })
                      : formatQtyWithUnit(item.quantity, item.baseUnit, t)}
                  </p>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <div className="border-border/70 flex flex-wrap items-center gap-2 border-t pt-2.5">
        {order.status === 'PLACED' && (
          <Button
            size="sm"
            loading={confirmPending}
            onClick={() => onConfirm(order)}
            className="rounded-full"
          >
            <Check className="size-4" />
            {t('staff.orders.confirm')}
          </Button>
        )}

        {order.status === 'CONFIRMED' && (
          <Button size="sm" onClick={() => onPack(order)} className="rounded-full">
            <Package className="size-4" />
            {t('staff.orders.pack')}
          </Button>
        )}

        {(order.status === 'PACKED' || order.status === 'OUT_FOR_DELIVERY') && (
          <Button size="sm" onClick={() => onAssign(order)} className="rounded-full">
            <Truck className="size-4" />
            {order.status === 'OUT_FOR_DELIVERY'
              ? t('delivery.reassignBtn', { defaultValue: 'Reassign' })
              : t('staff.orders.assign')}
          </Button>
        )}

        <Button
          type="button"
          variant="outline"
          size="sm"
          loading={triggerNotif.isPending}
          onClick={handleWhatsAppUpdate}
          className="rounded-full"
        >
          <MessageCircle className="size-4" />
          {t('notifications.whatsappUpdateBtn', { defaultValue: 'WhatsApp update' })}
        </Button>

        {canCancelOrder && (
          <Button
            variant="ghost"
            size="sm"
            className="text-destructive ml-auto rounded-full"
            onClick={() => onCancel(order)}
          >
            <XCircle className="size-4" />
            {t('staff.orders.cancel')}
          </Button>
        )}
      </div>
    </Card>
  )
}
