import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Bike,
  CheckCircle2,
  ClipboardList,
  MapPin,
  Phone,
  RefreshCw,
  Route,
  Truck,
  Wallet,
  WifiOff,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { CardGrid, PageShell } from '@/components/layout/PageShell'
import { PageHeader } from '@/components/PageHeader'
import { ListSkeleton } from '@/components/Skeletons'
import { Stat, StatGrid } from '@/components/Stat'
import { GreetingLine } from '@/features/auth/components/Greeting'
import { fmtTime } from '@/lib/dates'
import { dockBottom } from '@/lib/dock'
import { cn } from '@/lib/utils'
import { toApiError } from '@/lib/api'
import { dec, formatMoney, sumMoney } from '@/lib/money'
import { useMyDeliveryDay, useMyDeliveryOrders, useStartDelivery } from '../hooks'
import { byRound } from '@/features/orders/byRound'
import { useOrderLiveUpdates } from '@/features/orders/useOrderLiveUpdates'
import { AlertsCard } from '@/features/push/components/AlertsCard'
import type { DeliveryOrder } from '../types'
import { DeliverOrderDialog, FailOrderDialog } from '../components/DeliveryModals'
import { DeliveryOrderCard } from '../components/DeliveryOrderCard'
import { RiderDayPanel } from '../components/RiderDayPanel'
import { mapsRoute } from '../maps'

export default function DeliveryOrdersPage() {
  const { t } = useTranslation()
  useOrderLiveUpdates('ops')
  const orders = useMyDeliveryOrders()
  const startDelivery = useStartDelivery()
  const myDay = useMyDeliveryDay()
  // Cards the rider opened or closed by hand; the rest follow the default below.
  const [manualOpen, setManualOpen] = useState<Record<string, boolean>>({})

  const [deliverTarget, setDeliverTarget] = useState<DeliveryOrder | null>(null)
  const [failTarget, setFailTarget] = useState<DeliveryOrder | null>(null)
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  )
  const touchStartY = useRef<number | null>(null)

  // A stop that arrives while the page is open is announced.
  const known = useRef<Set<string> | null>(null)
  useEffect(() => {
    if (!orders.data) return
    const ids = orders.data.map((o) => String(o.orderId))
    const fresh = known.current ? ids.filter((id) => !known.current!.has(id)) : []
    known.current = new Set(ids)
    for (const id of fresh) toast.info(t('delivery.newForYou', { id }), { duration: 10_000 })
    if (fresh.length > 0) navigator.vibrate?.([200, 100, 200])
  }, [orders.data, t])

  useEffect(() => {
    const onOnline = () => setIsOnline(true)
    const onOffline = () => setIsOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  if (orders.isPending || orders.isLoading) {
    return (
      <PageShell>
        <ListSkeleton rows={3} />
      </PageShell>
    )
  }

  if (orders.isError) {
    return (
      <PageShell>
        <ErrorState onRetry={() => void orders.refetch()} />
      </PageShell>
    )
  }

  // On the way first, then what was promised earliest. Stops with the same PIN code come one after the other.
  const list = [...(orders.data ?? [])].sort(
    (a, b) =>
      Number(b.deliveryStatus === 'OUT_FOR_DELIVERY') -
        Number(a.deliveryStatus === 'OUT_FOR_DELIVERY') ||
      byRound(a, b) ||
      (a.pincode ?? '').localeCompare(b.pincode ?? ''),
  )
  const assignedCount = list.filter((o) => o.deliveryStatus === 'ASSIGNED').length
  const outCount = list.filter((o) => o.deliveryStatus === 'OUT_FOR_DELIVERY').length
  // The order list only holds unfinished drops, so "done" comes from the day summary.
  const doneCount =
    myDay.data?.deliveredToday ?? list.filter((o) => o.deliveryStatus === 'DELIVERED').length
  const cashToCollect = sumMoney(
    list
      .filter(
        (o) =>
          (o.deliveryStatus === 'ASSIGNED' || o.deliveryStatus === 'OUT_FOR_DELIVERY') &&
          dec(o.amountToCollect).gt(0),
      )
      .map((o) => o.amountToCollect),
  )

  const handleTouchStart = (e: React.TouchEvent) => {
    if (window.scrollY <= 2) {
      touchStartY.current = e.touches[0]?.clientY ?? null
    }
  }

  const handleTouchEnd = (e: React.TouchEvent) => {
    const start = touchStartY.current
    touchStartY.current = null
    if (start === null) return
    const end = e.changedTouches[0]?.clientY ?? start
    if (end - start > 75 && window.scrollY <= 2) {
      void orders.refetch()
    }
  }

  const activeOrder = list.find((o) => o.deliveryStatus === 'OUT_FOR_DELIVERY') ?? null
  // Open the drop in progress; with none, open the next one to start.
  const defaultOpenId = String(
    (activeOrder ?? list.find((o) => o.deliveryStatus === 'ASSIGNED'))?.orderId ?? '',
  )
  const isOpen = (o: DeliveryOrder) =>
    manualOpen[String(o.orderId)] ?? String(o.orderId) === defaultOpenId

  const activePhone = (activeOrder?.customerPhone ?? '').replace(/[^\d+]/g, '')
  const activeMapsUrl = activeOrder ? mapsRoute(activeOrder) : ''
  const openStops = list.filter(
    (o) => o.deliveryStatus === 'ASSIGNED' || o.deliveryStatus === 'OUT_FOR_DELIVERY',
  )

  return (
    <div onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}>
      <PageShell className={cn('pb-10', activeOrder && 'pb-24 sm:pb-10')}>
        {!isOnline && (
          <p
            role="alert"
            className="bg-tomato-light text-tomato flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-semibold"
          >
            <WifiOff className="size-4 shrink-0" aria-hidden />
            {t('delivery.offlineNotice')}
          </p>
        )}

        <PageHeader
          serif
          eyebrow={<GreetingLine>{t('greeting.rider')}</GreetingLine>}
          title={t('delivery.title')}
          subtitle={
            orders.dataUpdatedAt > 0
              ? t('delivery.lastSynced', {
                  time: fmtTime(new Date(orders.dataUpdatedAt).toISOString()),
                })
              : undefined
          }
          actions={
            <Button
              type="button"
              variant="outline"
              size="sm"
              title={t('delivery.pullToRefreshHint')}
              onClick={() => void orders.refetch()}
              disabled={orders.isFetching}
              className="pointer-coarse:h-11"
            >
              <RefreshCw
                className={cn('size-4', orders.isFetching && 'animate-spin')}
                aria-hidden
              />
              {t('common.refresh')}
            </Button>
          }
        />

        <StatGrid>
          <Stat
            label={t('delivery.summaryAssigned')}
            value={assignedCount}
            icon={<ClipboardList />}
          />
          <Stat label={t('delivery.summaryActive')} value={outCount} icon={<Bike />} />
          <Stat
            label={t('delivery.summaryDone')}
            value={doneCount}
            icon={<CheckCircle2 />}
            tone="positive"
          />
          <Stat
            label={t('delivery.summaryCollect')}
            value={formatMoney(cashToCollect)}
            icon={<Wallet />}
            tone="warning"
          />
        </StatGrid>

        {!activeOrder && <AlertsCard onlyWhenOff rider />}

        <div
          className={cn(
            'grid grid-cols-1 items-start gap-4',
            myDay.data && 'lg:grid-cols-[minmax(0,1fr)_21rem]',
          )}
        >
          <div className="min-w-0 space-y-4">
            {list.length === 0 ? (
              <EmptyState
                icon={<Truck className="size-10" aria-hidden />}
                title={t('delivery.noOrders')}
                actionLabel={t('delivery.refresh')}
                onAction={() => void orders.refetch()}
              />
            ) : (
              assignedCount === 0 &&
              outCount === 0 && (
                <EmptyState
                  icon={<CheckCircle2 className="text-primary size-10" aria-hidden />}
                  title={t('delivery.allCaughtUp')}
                  description={t('delivery.allCaughtUpHint')}
                />
              )
            )}

            {openStops.length > 1 && (
              <Button asChild variant="outline" className="max-sm:w-full">
                <a href={mapsRoute(...openStops)} target="_blank" rel="noopener noreferrer">
                  <Route className="text-primary" aria-hidden />
                  {t('delivery.wholeRoute', { count: openStops.length })}
                </a>
              </Button>
            )}

            <CardGrid min="23rem" className="items-start">
              {list.map((order) => (
                <DeliveryOrderCard
                  key={String(order.orderId)}
                  order={order}
                  startPending={startDelivery.isPending}
                  disabledOffline={!isOnline}
                  onStart={(id) =>
                    startDelivery.mutate(id, {
                      onError: (err) => toast.error(toApiError(err).message),
                    })
                  }
                  onDeliver={setDeliverTarget}
                  onFail={setFailTarget}
                  expanded={list.length === 1 || isOpen(order)}
                  onToggle={
                    list.length > 1
                      ? () =>
                          setManualOpen((m) => ({ ...m, [String(order.orderId)]: !isOpen(order) }))
                      : undefined
                  }
                />
              ))}
            </CardGrid>
          </div>

          {myDay.data && <RiderDayPanel day={myDay.data} />}
        </div>
      </PageShell>

      {activeOrder && (
        <div
          ref={dockBottom}
          data-testid="delivery-active-thumb-bar"
          className="bg-card border-border fixed inset-x-0 bottom-0 z-30 border-t px-3 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:hidden"
        >
          <div className="flex items-center gap-2">
            {activePhone && (
              <Button asChild variant="outline" size="lg" className="px-3.5">
                <a href={`tel:${activePhone}`} aria-label={t('delivery.callCustomer')}>
                  <Phone className="size-4.5" aria-hidden />
                </a>
              </Button>
            )}
            <Button asChild variant="outline" size="lg" className="px-3.5">
              <a
                href={activeMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t('delivery.openMaps')}
              >
                <MapPin className="size-4.5" aria-hidden />
              </a>
            </Button>
            <Button
              size="lg"
              disabled={!isOnline}
              onClick={() => setDeliverTarget(activeOrder)}
              className="min-w-0 flex-1 font-semibold"
            >
              <CheckCircle2 className="size-4.5" aria-hidden />#{activeOrder.orderId} ·{' '}
              {t('delivery.deliver')}
            </Button>
          </div>
        </div>
      )}

      <DeliverOrderDialog order={deliverTarget} onClose={() => setDeliverTarget(null)} />
      <FailOrderDialog order={failTarget} onClose={() => setFailTarget(null)} />
    </div>
  )
}
