import { useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  AlertCircle,
  Banknote,
  CheckCircle2,
  CreditCard,
  RefreshCw,
  Search,
  Wallet,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { DataTable } from '@/components/DataTable'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { PageShell } from '@/components/layout/PageShell'
import { LoadMore } from '@/components/LoadMore'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { PageHeader } from '@/components/PageHeader'
import { Panel } from '@/components/Panel'
import { ListSkeleton, StatGridSkeleton } from '@/components/Skeletons'
import { Stat, StatGrid } from '@/components/Stat'
import { StatusBadge } from '@/components/StatusBadge'
import { useStaffOrders } from '@/features/orders/hooks'
import type { OrderResponse } from '@/features/orders/types'
import { useShowMore } from '@/hooks/useShowMore'
import { toApiError } from '@/lib/api'
import { fmtDateTime, todayIST } from '@/lib/dates'
import { translatePaymentMethod, translatePaymentStatus } from '@/lib/i18nFormatters'
import { dec, formatMoney, sumMoney, toApiMoney } from '@/lib/money'
import { FailedRefundsCard } from '../components/FailedRefundsCard'
import { useOrderPayments, usePendingCash, useProcessRefunds, useSettleCash } from '../hooks'
import type { PendingCashItem } from '../types'

const billOf = (order: OrderResponse) => order.finalTotal ?? order.estimatedTotal

export default function PaymentsPage() {
  const { t } = useTranslation()
  const pendingCash = usePendingCash()
  const todayOrders = useStaffOrders({ date: todayIST() })
  const processRefunds = useProcessRefunds()

  const [settleTarget, setSettleTarget] = useState<PendingCashItem | null>(null)
  const [orderInput, setOrderInput] = useState('')
  const [lookupOrderId, setLookupOrderId] = useState('')
  const lookupRef = useRef<HTMLDivElement>(null)

  const orders = useMemo(() => todayOrders.data ?? [], [todayOrders.data])
  const list = useShowMore(orders, 20)

  const summary = useMemo(() => {
    const active = orders.filter((o) => o.status !== 'CANCELLED')
    const online = active.filter((o) => o.paymentMethod === 'ONLINE')
    const cod = active.filter((o) => o.paymentMethod === 'COD')
    return {
      cashHeld: sumMoney((pendingCash.data ?? []).map((p) => p.amount)),
      onlineCount: online.length,
      onlineTotal: sumMoney(online.map(billOf)),
      codCount: cod.length,
      codTotal: sumMoney(cod.map(billOf)),
      attentionCount: orders.filter(
        (o) =>
          o.status === 'PENDING_PAYMENT' ||
          (o.status === 'CANCELLED' && o.paymentMethod === 'ONLINE'),
      ).length,
    }
  }, [pendingCash.data, orders])

  const showPayments = (orderId: string) => {
    setOrderInput(orderId)
    setLookupOrderId(orderId)
    // On a phone the result is above the table, out of view.
    lookupRef.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' })
  }

  const handleProcessRefunds = () => {
    processRefunds.mutate(undefined, {
      onSuccess: (res) =>
        toast.success(t('staff.payments.refundProcessed', { count: res.refunded })),
      onError: (err) => toast.error(toApiError(err).message),
    })
  }

  return (
    <PageShell>
      <PageHeader
        title={t('nav.payments')}
        breadcrumbs={[{ label: t('staff.groups.money') }, { label: t('nav.payments') }]}
        actions={
          <Button
            variant="outline"
            size="sm"
            loading={processRefunds.isPending}
            onClick={handleProcessRefunds}
          >
            <RefreshCw aria-hidden />
            {t('staff.payments.processRefunds')}
          </Button>
        }
      />

      <FailedRefundsCard />

      {pendingCash.isLoading || todayOrders.isLoading ? (
        <StatGridSkeleton count={4} />
      ) : (
        <StatGrid isSlim>
          <Stat
            label={t('staff.dashboard.cashHeld')}
            value={formatMoney(summary.cashHeld)}
            tone={summary.cashHeld.gt(0) ? 'warning' : 'neutral'}
            icon={<Wallet />}
          />
          <Stat
            label={t('staff.payments.todayCod')}
            value={formatMoney(summary.codTotal)}
            hint={t('staff.payments.codOrdersCount', { count: summary.codCount })}
            tone="positive"
            icon={<Banknote />}
          />
          <Stat
            label={t('staff.payments.todayOnline')}
            value={formatMoney(summary.onlineTotal)}
            hint={t('staff.payments.onlineOrdersCount', { count: summary.onlineCount })}
            tone="positive"
            icon={<CreditCard />}
          />
          <Stat
            label={t('staff.payments.pendingAction')}
            value={summary.attentionCount}
            tone={summary.attentionCount > 0 ? 'danger' : 'neutral'}
            icon={<AlertCircle />}
          />
        </StatGrid>
      )}

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_26rem] xl:grid-rows-[auto_1fr]">
        <Panel
          title={t('staff.payments.cashSettlements')}
          icon={<Wallet className="text-primary" aria-hidden />}
        >
          {pendingCash.isLoading ? (
            <ListSkeleton rows={2} />
          ) : pendingCash.isError ? (
            <ErrorState onRetry={() => void pendingCash.refetch()} />
          ) : (pendingCash.data ?? []).length === 0 ? (
            <EmptyState compact title={t('staff.payments.noPendingCash')} />
          ) : (
            <ul className="divide-border/70 divide-y">
              {(pendingCash.data ?? []).map((item) => (
                <li
                  key={String(item.deliveryUserId)}
                  className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0 flex-1 basis-40">
                    <h3 className="font-semibold break-words">{item.fullName}</h3>
                    <p className="text-muted-foreground text-sm">
                      {t('staff.payments.codOrdersCount', { count: item.payments })}
                    </p>
                  </div>
                  <MoneyDisplay
                    value={item.amount}
                    className="font-display text-turmeric-foreground text-lg font-extrabold"
                  />
                  <Button size="sm" onClick={() => setSettleTarget(item)}>
                    <Banknote aria-hidden />
                    {t('staff.payments.markReceived')}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <div
          ref={lookupRef}
          className="scroll-mt-18 xl:sticky xl:top-18 xl:col-start-2 xl:row-span-2 xl:row-start-1"
        >
          <Panel
            title={t('staff.payments.orderHistoryTitle')}
            icon={<Search className="text-primary" aria-hidden />}
            description={t('staff.payments.refundsListNote')}
          >
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                setLookupOrderId(orderInput.trim())
              }}
            >
              <Input
                type="number"
                inputMode="numeric"
                min="1"
                value={orderInput}
                onChange={(e) => setOrderInput(e.target.value)}
                placeholder={t('staff.payments.orderIdPlaceholder')}
                aria-label={t('staff.payments.orderIdPlaceholder')}
              />
              <Button type="submit" variant="outline">
                {t('common.search')}
              </Button>
            </form>
            {lookupOrderId && <OrderPayments orderId={lookupOrderId} />}
          </Panel>
        </div>

        <section className="min-w-0 space-y-2">
          <h2 className="text-base font-bold">{t('staff.payments.todayOrdersTitle')}</h2>
          {todayOrders.isError ? (
            <ErrorState onRetry={() => void todayOrders.refetch()} />
          ) : orders.length === 0 ? (
            !todayOrders.isLoading && <EmptyState compact title={t('orders.noOrders')} />
          ) : (
            <>
              <DataTable compact stacked aria-label={t('payments.todaysTableAria')}>
                <thead>
                  <tr>
                    <th className="text-left">{t('notifications.colOrder')}</th>
                    <th className="text-left">{t('checkout.paymentMethod')}</th>
                    <th className="text-left">{t('common.status')}</th>
                    <th className="text-right">{t('common.total')}</th>
                  </tr>
                </thead>
                <tbody>
                  {list.visible.map((o) => (
                    <tr key={String(o.id)}>
                      <td>
                        <button
                          type="button"
                          onClick={() => showPayments(String(o.id))}
                          aria-label={t('payments.showForOrder', { id: o.id })}
                          className="text-primary font-display text-left font-bold hover:underline pointer-coarse:min-h-11 pointer-coarse:min-w-11"
                        >
                          #{o.id}
                        </button>
                      </td>
                      <td>{translatePaymentMethod(o.paymentMethod, t)}</td>
                      <td>
                        <StatusBadge kind="order" status={o.status} />
                      </td>
                      <td data-main="" className="text-right font-bold">
                        <MoneyDisplay value={billOf(o)} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
              <LoadMore
                shown={list.shown}
                total={list.total}
                hasMore={list.hasMore}
                onMore={list.showMore}
              />
            </>
          )}
        </section>
      </div>

      <SettleCashDialog
        key={String(settleTarget?.deliveryUserId ?? 'none')}
        item={settleTarget}
        onClose={() => setSettleTarget(null)}
      />
    </PageShell>
  )
}

/** Every payment and refund of one order. */
function OrderPayments({ orderId }: { orderId: string }) {
  const { t } = useTranslation()
  const payments = useOrderPayments(orderId)
  const rows = payments.data ?? []
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-bold">{t('payments.refundOrder', { id: orderId })}</h3>
      {payments.isLoading ? (
        <ListSkeleton rows={2} />
      ) : payments.isError ? (
        <ErrorState onRetry={() => void payments.refetch()} />
      ) : rows.length === 0 ? (
        <p className="text-muted-foreground text-sm">{t('payments.noneForOrder')}</p>
      ) : (
        <ul className="divide-y rounded-lg border text-sm">
          {rows.map((p) => (
            <li key={String(p.id)} className="flex items-start justify-between gap-3 px-3 py-2.5">
              <div className="min-w-0 space-y-1">
                <p className="flex flex-wrap items-center gap-1.5 font-semibold">
                  {t(`payments.kind.${p.kind}`)}
                  <Badge
                    variant={
                      p.status === 'SUCCESS'
                        ? 'success'
                        : p.status === 'FAILED'
                          ? 'destructive'
                          : 'warning'
                    }
                  >
                    {translatePaymentStatus(p.status, t)}
                  </Badge>
                </p>
                <p className="text-muted-foreground text-xs break-words">
                  {[translatePaymentMethod(p.method, t), fmtDateTime(p.createdAt), p.reference]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
              <MoneyDisplay value={p.amount} className="font-display shrink-0 font-bold" />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function SettleCashDialog({
  item,
  onClose,
}: {
  item: PendingCashItem | null
  onClose: () => void
}) {
  const { t } = useTranslation()
  const settleCash = useSettleCash()
  const [receivedAmount, setReceivedAmount] = useState(item ? String(item.amount) : '')
  const [error, setError] = useState<string | null>(null)

  const handleConfirm = () => {
    if (!item || settleCash.isPending) return
    setError(null)
    if (!dec(receivedAmount).eq(dec(item.amount))) {
      setError(t('delivery.amountMismatch', { amount: item.amount }))
      return
    }
    settleCash.mutate(
      { deliveryUserId: item.deliveryUserId, receivedAmount: toApiMoney(receivedAmount) },
      {
        onSuccess: () => {
          toast.success(t('common.done'))
          onClose()
        },
        onError: (err) => setError(toApiError(err).message),
      },
    )
  }

  return (
    <Dialog open={Boolean(item)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        {item && (
          <>
            <DialogHeader>
              <DialogTitle>{item.fullName}</DialogTitle>
            </DialogHeader>

            {error && (
              <p role="alert" className="bg-tomato-light text-tomato rounded-lg p-3 text-sm">
                {error}
              </p>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="settle-amt">{t('delivery.amountCollected')}</Label>
              <Input
                id="settle-amt"
                type="number"
                step="0.01"
                value={receivedAmount}
                onChange={(e) => setReceivedAmount(e.target.value)}
              />
              <p className="text-muted-foreground text-xs">{t('staff.payments.exactAmountHint')}</p>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={onClose}>
                {t('common.cancel')}
              </Button>
              <Button loading={settleCash.isPending} onClick={handleConfirm}>
                <CheckCircle2 aria-hidden />
                {t('common.confirm')}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
