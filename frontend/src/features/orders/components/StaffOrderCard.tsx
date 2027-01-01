import { useTranslation } from 'react-i18next'
import { Check, MapPin, MessageCircle, Package, Truck, XCircle } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { RoundBadge } from '@/components/RoundBadge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { ShortList } from '@/components/ShortList'
import { StatusBadge } from '@/components/StatusBadge'
import { VegetableImage } from '@/components/VegetableImage'
import type { StaffCatalogItem } from '@/features/catalog/types'
import { useAuthStore } from '@/features/auth/store'
import { useTriggerOrderNotification } from '@/features/notifications/hooks'
import { mapOrderStatusToEvent } from '@/features/notifications/whatsappTemplates'
import { useVegetableName } from '@/hooks/useVegetableName'
import { toApiError } from '@/lib/api'
import { fmtDateTime } from '@/lib/dates'
import { formatAddressWithPincode } from '@/lib/address'
import {
  formatQtyWithUnit,
  translateDeliveryStatus,
  translatePaymentMethod,
  translatePaymentStatus,
} from '@/lib/i18nFormatters'
import { ApproveWithoutCode } from '@/features/delivery/components/ApproveWithoutCode'
import { InPlaceOf } from './ReplaceItem'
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
  const { name } = useVegetableName()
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
    <Card className="@container flex flex-col gap-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
            <h2 className="font-display text-lg leading-none font-bold">#{order.id}</h2>
            {order.dailyToken && (
              <Badge variant="secondary" className="font-bold">
                {t('orders.tokenPrefix', { token: order.dailyToken })}
              </Badge>
            )}
            <StatusBadge kind="order" status={order.status} />
            <RoundBadge
              from={order.deliveryFrom}
              to={order.deliveryTo}
              day={order.deliveryDate}
              isOpen={!['DELIVERED', 'CANCELLED'].includes(order.status)}
            />
          </div>
          <p className="text-muted-foreground text-xs">
            {t('staff.orders.orderedAt', { time: fmtDateTime(order.createdAt) })}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <span className="text-muted-foreground block text-xs">
            {order.finalTotal !== null ? t('orders.finalBill') : t('common.estimated')}
          </span>
          <MoneyDisplay
            value={order.finalTotal ?? order.estimatedTotal}
            className="font-display text-primary text-lg leading-tight font-extrabold"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <Badge variant="outline">{translatePaymentMethod(order.paymentMethod, t)}</Badge>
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
        {order.phoneChecked === false && !['DELIVERED', 'CANCELLED'].includes(order.status) && (
          <Badge variant="warning">{t('customerHelp.notChecked')}</Badge>
        )}
      </div>

      <div className="space-y-1 text-sm">
        <p className="flex items-start gap-1.5">
          <MapPin className="text-muted-foreground mt-0.5 size-4 shrink-0" aria-hidden />
          <span className="min-w-0 break-words">
            {formatAddressWithPincode(order.deliveryAddress, order.deliveryPincode)}
          </span>
        </p>
        {(order.ifUnavailable === 'CALL' || order.ifUnavailable === 'REPLACE') &&
          (order.status === 'PLACED' || order.status === 'CONFIRMED') && (
            <p className="pl-5.5">{t(`ifUnavailable.staff.${order.ifUnavailable}`)}</p>
          )}
        {order.deliveryInstructions && (
          <p className="pl-5.5 font-medium break-words">
            {t('delivery.board.note', { text: order.deliveryInstructions })}
          </p>
        )}
      </div>

      {order.items.length > 0 && (
        <div className="border-border/70 border-t pt-3">
          <ShortList
            items={order.items}
            limit={6}
            className="grid grid-cols-1 gap-x-3 gap-y-2.5 divide-y-0 @[22rem]:grid-cols-2"
          >
            {(item) => {
              const meta = catalogById.get(String(item.vegetableId))
              return (
                <li key={String(item.vegetableId)} className="flex min-w-0 items-center gap-2.5">
                  <VegetableImage
                    nameEn={item.vegetableName}
                    imageUrl={meta?.imageUrl}
                    category={meta?.category}
                    alt=""
                    size="xs"
                  />
                  <div className="min-w-0 flex-1 text-xs">
                    <p className="text-sm leading-snug font-semibold break-words">
                      {name({ nameEn: item.vegetableName })}
                    </p>
                    <p className="text-muted-foreground">
                      {item.actualQuantity !== null
                        ? t('staff.orders.packedVsOrdered', {
                            actual: formatQtyWithUnit(item.actualQuantity, item.baseUnit, t),
                            ordered: formatQtyWithUnit(item.quantity, item.baseUnit, t),
                          })
                        : formatQtyWithUnit(item.quantity, item.baseUnit, t)}
                    </p>
                    <InPlaceOf order={order} item={item} />
                  </div>
                </li>
              )
            }}
          </ShortList>
        </div>
      )}

      <div className="border-border/70 mt-auto flex flex-wrap items-center gap-2 border-t pt-3">
        {order.status === 'PLACED' && (
          <Button size="sm" loading={confirmPending} onClick={() => onConfirm(order)}>
            <Check aria-hidden />
            {t('staff.orders.confirm')}
          </Button>
        )}

        {order.status === 'CONFIRMED' && (
          <Button size="sm" onClick={() => onPack(order)}>
            <Package aria-hidden />
            {t('staff.orders.pack')}
          </Button>
        )}

        {(order.status === 'PACKED' || order.status === 'OUT_FOR_DELIVERY') && (
          <Button size="sm" onClick={() => onAssign(order)}>
            <Truck aria-hidden />
            {order.status === 'OUT_FOR_DELIVERY'
              ? t('delivery.reassignBtn')
              : t('staff.orders.assign')}
          </Button>
        )}

        {order.status === 'OUT_FOR_DELIVERY' && order.deliveryStatus !== 'FAILED' && (
          <ApproveWithoutCode orderId={order.id} />
        )}

        {order.status === 'PACKED' && order.deliveryStatus === 'ASSIGNED' && (
          <p className="text-muted-foreground order-last basis-full text-sm">
            {t('delivery.waitingForStart')}
          </p>
        )}

        <Button
          type="button"
          variant="outline"
          size="sm"
          loading={triggerNotif.isPending}
          onClick={handleWhatsAppUpdate}
        >
          <MessageCircle aria-hidden />
          {t('notifications.whatsappUpdateBtn')}
        </Button>

        {canCancelOrder && (
          <Button
            variant="ghost"
            size="sm"
            className="text-destructive ml-auto"
            onClick={() => onCancel(order)}
          >
            <XCircle aria-hidden />
            {t('staff.orders.cancel')}
          </Button>
        )}
      </div>
    </Card>
  )
}
