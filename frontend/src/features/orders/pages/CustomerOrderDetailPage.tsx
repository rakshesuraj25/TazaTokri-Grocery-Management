import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { deliveryOnText } from '@/features/settings/deliveryDay'
import {
  BookmarkPlus,
  Printer,
  ReceiptIndianRupee,
  RotateCcw,
  ShoppingBasket,
  XCircle,
} from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ErrorState } from '@/components/EmptyState'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { PageHeader } from '@/components/PageHeader'
import { PageShell } from '@/components/layout/PageShell'
import { Panel } from '@/components/Panel'
import { StatusBadge } from '@/components/StatusBadge'
import { ListSkeleton } from '@/components/Skeletons'
import { VegetableImage } from '@/components/VegetableImage'
import { useCartStore } from '@/features/cart/store'
import { useAuthStore } from '@/features/auth/store'
import { usePublicVegetables } from '@/features/catalog/hooks'
import { usePublicStoreSettings } from '@/features/settings/hooks'
import { SaveCurrentBasketDialog } from '@/features/baskets/components/SaveCurrentBasketDialog'
import { CustomerOrderWhatsAppBar } from '@/features/notifications/components/CustomerOrderWhatsAppBar'
import { PAYMENT_POLL_INTERVAL_MS } from '@/lib/businessRules'
import { formatQtyWithUnit } from '@/lib/i18nFormatters'
import { toApiError } from '@/lib/api'
import {
  useCancelCustomerOrder,
  useCustomerOrder,
  useFailOnlinePayment,
  useStartOnlinePayment,
  useVerifyOnlinePayment,
} from '../hooks'
import { customerDeliveryLabel, customerPaymentLabel } from '../customerStatusLabels'
import { mapOrderItemsToCart } from '../orderAgain'
import { isRunning } from '../runningOrder'
import { usePaymentCheck } from '../usePaymentCheck'
import { useOrderLiveUpdates } from '../useOrderLiveUpdates'
import { useVegetableName } from '@/hooks/useVegetableName'
import {
  CustomerOrderReceiptDialog,
  resolveOrderDocumentKind,
} from '../components/CustomerOrderReceiptDialog'
import { InPlaceOf } from '../components/ReplaceItem'
import { OrderPlacedNote } from '../components/OrderPlacedNote'
import { OrderStatusStepper } from '../components/OrderStatusStepper'
import { PendingPaymentCard } from '../components/PendingPaymentCard'
import { DeliveryCodeCard } from '../components/DeliveryCodeCard'
import { KeepFreshCard } from '../components/KeepFreshCard'
import { AlertsCard } from '@/features/push/components/AlertsCard'
import { ReportProblemCard } from '@/features/complaints/components/ReportProblemCard'

interface RazorpaySuccessPayload {
  razorpay_order_id: string
  razorpay_payment_id: string
  razorpay_signature: string
}

interface RazorpayFailedPayload {
  error?: {
    description?: string
    reason?: string
    metadata?: {
      order_id?: string
      payment_id?: string
    }
  }
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void
      on?: (event: string, handler: (res: RazorpayFailedPayload) => void) => void
    }
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') {
      resolve(false)
      return
    }
    if (window.Razorpay) {
      resolve(true)
      return
    }
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]',
    )
    if (existing) {
      existing.addEventListener('load', () => resolve(true))
      existing.addEventListener('error', () => resolve(false))
      return
    }
    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.async = true
    script.onload = () => resolve(true)
    script.onerror = () => resolve(false)
    document.body.appendChild(script)
  })
}

export default function CustomerOrderDetailPage() {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const justPlaced = Boolean((useLocation().state as { justPlaced?: boolean } | null)?.justPlaced)
  const [polling, setPolling] = useState(false)
  const [payError, setPayError] = useState<string | null>(null)
  const [onlineUnavailableFromError, setOnlineUnavailableFromError] = useState(false)
  const [skippedNotice, setSkippedNotice] = useState<string[]>([])
  const [saveBasketOpen, setSaveBasketOpen] = useState(false)
  const [receiptOpen, setReceiptOpen] = useState(false)

  const orderQuery = useCustomerOrder(id, polling ? PAYMENT_POLL_INTERVAL_MS : false)
  useOrderLiveUpdates('customer', isRunning(orderQuery.data))
  const paymentArrived = usePaymentCheck(orderQuery.data)
  const { settings } = usePublicStoreSettings()
  const catalog = usePublicVegetables()
  const cancelOrder = useCancelCustomerOrder()
  const startPay = useStartOnlinePayment()
  const verifyPay = useVerifyOnlinePayment()
  const failPay = useFailOnlinePayment()
  const payingRef = useRef(false)
  const addItem = useCartStore((s) => s.addItem)
  const user = useAuthStore((s) => s.user)

  useEffect(() => {
    if (polling && orderQuery.data && orderQuery.data.status !== 'PENDING_PAYMENT') {
      setPolling(false)
    }
  }, [polling, orderQuery.data])

  if (orderQuery.isPending || orderQuery.isLoading) {
    return (
      <PageShell>
        <ListSkeleton rows={4} />
      </PageShell>
    )
  }

  if (orderQuery.isError || !orderQuery.data) {
    return (
      <PageShell>
        <ErrorState onRetry={() => void orderQuery.refetch()} />
      </PageShell>
    )
  }

  const order = orderQuery.data
  const paymentLabel = customerPaymentLabel(order, t)
  const deliveryLabel = customerDeliveryLabel(order, t)
  const onlineUnavailable = onlineUnavailableFromError || settings?.onlinePaymentAvailable !== true

  const handlePayNow = async () => {
    if (onlineUnavailable || payingRef.current || startPay.isPending || verifyPay.isPending) return
    payingRef.current = true
    setPayError(null)
    const isLoaded = await loadRazorpayScript()
    if (!isLoaded && !window.Razorpay) {
      payingRef.current = false
      setPayError(
        t('checkout.gatewaySdkLoadError', {
          defaultValue:
            'Unable to load payment gateway SDK. Please check your internet connection.',
        }),
      )
      return
    }

    startPay.mutate(order.id, {
      onSuccess: (init) => {
        if (window.Razorpay) {
          const rzp = new window.Razorpay({
            key: init.keyId,
            amount: init.amountPaise,
            currency: init.currency,
            order_id: init.razorpayOrderId,
            name: 'TazaTokri',
            description: `Payment for Order #${order.id}`,
            prefill: {
              name: user?.fullName,
              contact: user?.phone,
            },
            theme: {
              color: '#2F6B45',
            },
            modal: {
              ondismiss: () => {
                payingRef.current = false
                setPolling(false)
                void paymentArrived()
              },
            },
            handler: (res: RazorpaySuccessPayload) => {
              if (
                !res?.razorpay_order_id ||
                !res?.razorpay_payment_id ||
                !res?.razorpay_signature
              ) {
                payingRef.current = false
                setPolling(false)
                setPayError(
                  t('checkout.invalidGatewayResponse', {
                    defaultValue: 'Incomplete payment response received. Please try again.',
                  }),
                )
                return
              }
              setPolling(true)
              verifyPay.mutate(
                {
                  orderId: order.id,
                  body: {
                    razorpayOrderId: res.razorpay_order_id,
                    razorpayPaymentId: res.razorpay_payment_id,
                    razorpaySignature: res.razorpay_signature,
                  },
                },
                {
                  onSuccess: () => {
                    payingRef.current = false
                    setPolling(false)
                    setPayError(null)
                    toast.success(
                      t('checkout.paymentVerified', {
                        defaultValue: 'Payment verified and order placed!',
                      }),
                    )
                  },
                  onError: (err) => {
                    payingRef.current = false
                    setPolling(false)
                    setPayError(toApiError(err).message)
                  },
                },
              )
            },
          })
          rzp.on?.('payment.failed', (res: RazorpayFailedPayload) => {
            payingRef.current = false
            setPolling(false)
            const msg =
              res?.error?.description ||
              t('checkout.paymentFailed', {
                defaultValue: 'Payment failed. You can try paying again.',
              })
            setPayError(msg)
            failPay.mutate({
              orderId: order.id,
              body: {
                razorpayOrderId: res?.error?.metadata?.order_id || init.razorpayOrderId,
                razorpayPaymentId: res?.error?.metadata?.payment_id,
                reason: res?.error?.reason || msg,
              },
            })
          })
          rzp.open()
        } else {
          payingRef.current = false
          setPolling(true)
        }
      },
      onError: (err) => {
        payingRef.current = false
        const apiErr = toApiError(err)
        const unavailable =
          apiErr.status === 400 &&
          apiErr.message.toLowerCase().includes('online payment is not available')
        if (unavailable) {
          setOnlineUnavailableFromError(true)
        }
        setPayError(
          unavailable
            ? t('checkout.onlineUnavailableNow', {
                defaultValue: 'Online payment is not available right now',
              })
            : apiErr.message,
        )
      },
    })
  }

  const handleCancel = async () => {
    // Never cancel an order that was paid a moment ago.
    if (order.status === 'PENDING_PAYMENT' && (await paymentArrived())) {
      toast.success(t('checkout.paymentArrived'))
      return
    }
    cancelOrder.mutate(
      { id: order.id },
      {
        onSuccess: () => toast.success(t('orders.cancelSuccess')),
        onError: (err) => toast.error(toApiError(err).message),
      },
    )
  }

  const handleOrderAgain = () => {
    if (!catalog.data) return
    const { matched, skipped } = mapOrderItemsToCart(order.items, catalog.data)
    for (const item of matched) addItem(item)
    setSkippedNotice(skipped)
    if (matched.length > 0 && skipped.length === 0) {
      toast.success(t('orders.orderAgainAdded', { defaultValue: 'Added items to your cart' }))
      navigate('/shop')
    }
  }

  const canCancel =
    order.status === 'PENDING_PAYMENT' || order.status === 'PLACED' || order.status === 'CONFIRMED'

  const documentKind = resolveOrderDocumentKind(order)

  return (
    <PageShell>
      <PageHeader
        backTo="/shop/orders"
        title={`#${order.id}`}
        serif
        subtitle={deliveryOnText(order, t)}
        actions={
          <>
            {order.dailyToken && (
              <Badge variant="secondary" className="money-num">
                {t('orders.tokenPrefix', { token: order.dailyToken })}
              </Badge>
            )}
            <StatusBadge kind="order" status={order.status} />
            {paymentLabel && <Badge variant="outline">{paymentLabel}</Badge>}
            {deliveryLabel && <Badge variant="outline">{deliveryLabel}</Badge>}
          </>
        }
      />

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_25rem]">
        <div className="min-w-0 space-y-4">
          {justPlaced && ['PENDING_PAYMENT', 'PLACED'].includes(order.status) && (
            <OrderPlacedNote paid={order.status !== 'PENDING_PAYMENT'} />
          )}
          <Card className="p-4">
            <OrderStatusStepper status={order.status} />
          </Card>

          {payError && (
            <p
              role="alert"
              className="bg-tomato-light text-tomato rounded-xl p-3 text-sm font-medium"
            >
              {payError}
            </p>
          )}

          {skippedNotice.length > 0 && (
            <p
              role="status"
              className="bg-turmeric-light text-turmeric-foreground rounded-xl p-3 text-sm font-medium"
            >
              {t('orders.orderAgainPartial', { items: skippedNotice.join(', ') })}
            </p>
          )}

          {order.status === 'PENDING_PAYMENT' && (
            <PendingPaymentCard
              createdAt={order.createdAt}
              loading={startPay.isPending || verifyPay.isPending}
              onlineUnavailable={onlineUnavailable}
              onPayNow={handlePayNow}
            />
          )}

          {order.status === 'OUT_FOR_DELIVERY' && <DeliveryCodeCard orderId={order.id} />}

          <Panel
            title={`${t('orders.items')} (${order.items.length})`}
            icon={<ShoppingBasket className="text-primary" aria-hidden />}
          >
            <ul className="grid grid-cols-1 gap-x-8 xl:grid-cols-2">
              {order.items.map((item, index) => (
                <li
                  key={`${item.vegetableId}-${index}`}
                  className="border-border/70 flex items-center gap-3 border-t py-2.5 text-sm"
                >
                  <VegetableImage
                    nameEn={item.vegetableName}
                    alt=""
                    size="xs"
                    className="!rounded-lg"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="leading-snug font-bold break-words">
                      {name({ nameEn: item.vegetableName })}
                    </p>
                    <p className="text-muted-foreground text-xs">
                      {item.actualQuantity !== null
                        ? t('staff.orders.packedVsOrdered', {
                            actual: formatQtyWithUnit(item.actualQuantity, item.baseUnit, t),
                            ordered: formatQtyWithUnit(item.quantity, item.baseUnit, t),
                          })
                        : formatQtyWithUnit(item.quantity, item.baseUnit, t)}{' '}
                      × <MoneyDisplay trimZeroPaise value={item.unitPrice} />
                    </p>
                    <InPlaceOf order={order} item={item} />
                  </div>
                  <MoneyDisplay
                    trimZeroPaise
                    value={item.finalLineTotal ?? item.estimatedLineTotal}
                    className="shrink-0 font-bold"
                  />
                </li>
              ))}
            </ul>
          </Panel>

          <KeepFreshCard order={order} />
        </div>

        <div className="min-w-0 space-y-4">
          <Panel
            title={order.finalTotal !== null ? t('orders.finalBill') : t('orders.estimatedBill')}
            icon={<ReceiptIndianRupee className="text-primary" aria-hidden />}
          >
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between gap-3">
                <span className="text-muted-foreground">{t('cart.subtotal')}</span>
                <MoneyDisplay trimZeroPaise value={order.subtotal} />
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-muted-foreground">{t('cart.deliveryFee')}</span>
                <MoneyDisplay trimZeroPaise value={order.deliveryFee} />
              </div>
              <div className="border-border/70 flex items-baseline justify-between gap-3 border-t pt-2 font-bold">
                <span>{t('common.total')}</span>
                <MoneyDisplay
                  trimZeroPaise
                  value={order.finalTotal ?? order.estimatedTotal}
                  className="font-display text-xl font-extrabold"
                />
              </div>
              <p className="text-muted-foreground pt-1 text-xs">{t('orders.finalBillNote')}</p>
            </div>

            <div className="flex flex-wrap gap-2 [&>*]:grow">
              {catalog.data && (
                <>
                  <Button type="button" onClick={handleOrderAgain}>
                    <RotateCcw className="size-4" aria-hidden />
                    {t('orders.orderAgain')}
                  </Button>
                  <Button type="button" variant="outline" onClick={() => setSaveBasketOpen(true)}>
                    <BookmarkPlus className="size-4" aria-hidden />
                    {t('baskets.saveOrderAsBasket')}
                  </Button>
                </>
              )}
              {documentKind !== 'UNPAID_NOTICE' && (
                <Button type="button" variant="outline" onClick={() => setReceiptOpen(true)}>
                  <Printer className="size-4" aria-hidden />
                  {documentKind === 'PAYMENT_RECEIPT'
                    ? t('orders.printPaymentReceipt')
                    : t('orders.printOrderConfirmation')}
                </Button>
              )}
              {canCancel && (
                <Button
                  variant="outline"
                  className="text-destructive"
                  loading={cancelOrder.isPending}
                  onClick={() => void handleCancel()}
                >
                  <XCircle className="size-4" aria-hidden />
                  {t('orders.cancelOrder')}
                </Button>
              )}
            </div>
          </Panel>

          {['PLACED', 'CONFIRMED', 'PACKED'].includes(order.status) && <AlertsCard onlyWhenOff />}
          {order.status === 'DELIVERED' && (
            <ReportProblemCard orderId={order.id} items={order.items} />
          )}

          <CustomerOrderWhatsAppBar order={order} />
        </div>
      </div>

      <CustomerOrderReceiptDialog
        order={receiptOpen ? order : null}
        onClose={() => setReceiptOpen(false)}
      />

      {catalog.data && (
        <SaveCurrentBasketDialog
          open={saveBasketOpen}
          items={mapOrderItemsToCart(order.items, catalog.data).matched}
          onClose={() => setSaveBasketOpen(false)}
        />
      )}
    </PageShell>
  )
}
