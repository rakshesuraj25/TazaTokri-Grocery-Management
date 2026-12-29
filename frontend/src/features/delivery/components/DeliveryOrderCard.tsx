import { useTranslation } from 'react-i18next'
import {
  Banknote,
  Camera,
  CheckCircle2,
  ChevronDown,
  MapPin,
  MessageSquareText,
  Phone,
  Play,
  ShieldCheck,
  XCircle,
} from 'lucide-react'
import { Badge, type BadgeProps } from '@/components/ui/badge'
import { RoundBadge } from '@/components/RoundBadge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { VegetableImage } from '@/components/VegetableImage'
import { useVegetableName } from '@/hooks/useVegetableName'
import { formatAddressWithPincode } from '@/lib/address'
import { translatePaymentMethod, translateUnit } from '@/lib/i18nFormatters'
import { dec, formatQty } from '@/lib/money'
import { cn } from '@/lib/utils'
import { mapsRoute } from '../maps'
import type { DeliveryOrder } from '../types'

interface DeliveryOrderCardProps {
  order: DeliveryOrder
  startPending: boolean
  disabledOffline?: boolean
  onStart: (orderId: string | number) => void
  onDeliver: (order: DeliveryOrder) => void
  onFail: (order: DeliveryOrder) => void
  /** Folded cards hide the item list and call/map buttons; the main action stays visible. */
  expanded?: boolean
  onToggle?: () => void
}

const STATUS_VARIANT: Record<string, BadgeProps['variant']> = {
  DELIVERED: 'success',
  FAILED: 'destructive',
  OUT_FOR_DELIVERY: 'warning',
}

/** Big enough for a thumb; long Marathi words may take two lines. */
const MAIN_ACTION = 'h-auto min-h-14 px-3 py-2 text-base leading-tight whitespace-normal'

export function DeliveryOrderCard({
  order,
  startPending,
  disabledOffline = false,
  onStart,
  onDeliver,
  onFail,
  expanded = true,
  onToggle,
}: DeliveryOrderCardProps) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const cleanPhone = (order.customerPhone ?? '').replace(/[^\d+]/g, '')
  const mapsUrl = mapsRoute(order)
  const hasDue = dec(order.amountToCollect).gt(0)

  return (
    <Card
      data-testid={`delivery-order-card-${order.orderId}`}
      className={cn(
        'space-y-3 p-4',
        order.deliveryStatus === 'OUT_FOR_DELIVERY' && 'border-primary/60 ring-primary/20 ring-2',
        order.deliveryStatus === 'FAILED' && 'border-tomato/40',
      )}
    >
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-lg leading-tight font-extrabold">#{order.orderId}</h2>
          <Badge variant={STATUS_VARIANT[order.deliveryStatus] ?? 'secondary'}>
            {t(`delivery.status.${order.deliveryStatus}`)}
          </Badge>
          <RoundBadge from={order.deliveryFrom} to={order.deliveryTo} day={order.deliveryDate} />
          {order.otpVerified && (
            <Badge variant="success">
              <ShieldCheck className="size-3" aria-hidden />
              {order.otpVerificationMethod === 'MANUAL_OVERRIDE'
                ? t('delivery.manualVerifiedBadge')
                : t('delivery.otpVerifiedBadge')}
            </Badge>
          )}
          {order.hasProofPhoto && (
            <Badge variant="secondary">
              <Camera className="size-3" aria-hidden />
              {t('delivery.podUploadedBadge')}
            </Badge>
          )}
        </div>
        <p className="text-base font-semibold break-words">{order.customerName}</p>
        <p className="text-muted-foreground text-sm break-words">
          {formatAddressWithPincode(order.address, order.pincode)}
        </p>
      </div>

      {order.deliveryInstructions && (
        <p className="bg-surface-subtle flex items-start gap-2 rounded-lg px-3 py-2 text-sm font-medium">
          <MessageSquareText className="text-primary mt-0.5 size-4 shrink-0" aria-hidden />
          <span className="min-w-0 break-words">{order.deliveryInstructions}</span>
        </p>
      )}

      {hasDue ? (
        <p className="bg-turmeric-light text-turmeric-foreground flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold">
          <Banknote className="size-4.5 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1">
            {t('delivery.collectAmount')} · {translatePaymentMethod(order.paymentMethod, t)}
          </span>
          <MoneyDisplay
            value={order.amountToCollect}
            className="font-display text-xl font-extrabold"
          />
        </p>
      ) : (
        <p className="bg-sage text-primary flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold">
          <CheckCircle2 className="size-4.5 shrink-0" aria-hidden />
          {t('delivery.prepaidCollectNothing')}
        </p>
      )}

      {onToggle && (
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          data-testid={`delivery-card-toggle-${order.orderId}`}
          className="text-muted-foreground hover:text-foreground flex min-h-11 w-full items-center justify-between gap-2 text-sm font-semibold"
        >
          <span className="text-left">
            {expanded
              ? t('delivery.hideDetails')
              : t('delivery.showDetails', { count: order.items.length })}
          </span>
          <ChevronDown
            className={cn('size-4 shrink-0 transition-transform', expanded && 'rotate-180')}
            aria-hidden
          />
        </button>
      )}

      {expanded && (
        <>
          <ul className="border-border/70 grid grid-cols-2 gap-x-3 gap-y-2.5 border-t pt-3 text-sm">
            {order.items.map((line, i) => (
              <li key={i} className="flex min-w-0 items-center gap-2.5">
                <VegetableImage nameEn={line.vegetable} alt="" size="xs" className="!rounded-lg" />
                <div className="min-w-0">
                  <p className="line-clamp-2 leading-snug font-semibold break-words">
                    {name({ nameEn: line.vegetable })}
                  </p>
                  <p className="text-muted-foreground">
                    {formatQty(line.packedQuantity)} {translateUnit(line.unit, t)}
                  </p>
                </div>
              </li>
            ))}
          </ul>

          <div className="grid grid-cols-2 gap-2">
            {cleanPhone ? (
              <Button asChild variant="outline" size="lg">
                <a href={`tel:${cleanPhone}`}>
                  <Phone className="size-4" aria-hidden />
                  {t('delivery.callCustomer')}
                </a>
              </Button>
            ) : (
              <Button type="button" variant="outline" size="lg" disabled>
                <Phone className="size-4" aria-hidden />
                {t('delivery.noPhone')}
              </Button>
            )}
            <Button asChild variant="outline" size="lg" className="px-3">
              <a href={mapsUrl} target="_blank" rel="noopener noreferrer">
                <MapPin className="size-4 max-[359px]:hidden" aria-hidden />
                {t('delivery.openMaps')}
              </a>
            </Button>
          </div>
        </>
      )}

      {order.deliveryStatus === 'ASSIGNED' && (
        <Button
          className={cn(MAIN_ACTION, 'w-full')}
          disabled={disabledOffline}
          loading={startPending}
          onClick={() => onStart(order.orderId)}
        >
          <Play className="size-5" aria-hidden />
          {t('delivery.startDelivery')}
        </Button>
      )}

      {order.deliveryStatus === 'OUT_FOR_DELIVERY' && (
        <div className="grid grid-cols-2 gap-2">
          <Button
            disabled={disabledOffline}
            onClick={() => onDeliver(order)}
            className={MAIN_ACTION}
          >
            <CheckCircle2 className="size-5 shrink-0" aria-hidden />
            {t('delivery.deliver')}
          </Button>
          {/* Not a filled button: nobody should press it by mistake at the door. */}
          <Button
            variant="outline"
            disabled={disabledOffline}
            onClick={() => onFail(order)}
            className={cn(MAIN_ACTION, 'text-tomato border-tomato/40 hover:bg-tomato-light')}
          >
            <XCircle className="size-5 shrink-0" aria-hidden />
            {t('delivery.unableToDeliver')}
          </Button>
        </div>
      )}
    </Card>
  )
}
