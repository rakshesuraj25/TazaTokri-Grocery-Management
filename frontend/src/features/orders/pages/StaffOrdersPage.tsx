import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PackageCheck, ShoppingBag, Truck } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { FilterChips, SearchBox } from '@/components/Filters'
import { CardGrid, PageShell, StickyBar } from '@/components/layout/PageShell'
import { LoadMore } from '@/components/LoadMore'
import { PageHeader } from '@/components/PageHeader'
import { useStaffCatalog } from '@/features/catalog/hooks'
import { StaffDeliveryBoardPanel } from '@/features/delivery/components/StaffDeliveryBoardPanel'
import { ShopAlertsButton } from '@/features/push/components/ShopAlertsButton'
import { useShowMore } from '@/hooks/useShowMore'
import { toApiError } from '@/lib/api'
import { addDaysIST, fmtDate, todayIST } from '@/lib/dates'
import { byRound } from '../byRound'
import { useConfirmOrder, useStaffOrders } from '../hooks'
import { useOrderLiveUpdates } from '../useOrderLiveUpdates'
import type { OrderResponse, OrderStatus } from '../types'
import {
  AssignDeliveryDialog,
  CancelStaffOrderDialog,
  PackOrderDialog,
} from '../components/StaffOrderModals'
import { StaffOrderCard } from '../components/StaffOrderCard'
import { PackingMode } from '../components/PackingMode'

type StatusFilter = OrderStatus | 'ALL'

const TO_DO = 'TO_DO'

const STATUS_FILTERS: StatusFilter[] = [
  'ALL',
  'PLACED',
  'CONFIRMED',
  'PACKED',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
]

export default function StaffOrdersPage() {
  const { t } = useTranslation()
  useOrderLiveUpdates('ops')
  const today = todayIST()
  const tomorrow = addDaysIST(today, 1)
  // 'TO_DO' shows every open order, whatever its day: one placed at night is for tomorrow and must not be missed.
  const [view, setView] = useState<string>(TO_DO)
  const isToDo = view === TO_DO
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL')
  const [search, setSearch] = useState('')
  const [packingMode, setPackingMode] = useState(false)
  const [packTarget, setPackTarget] = useState<OrderResponse | null>(null)
  const [assignTarget, setAssignTarget] = useState<OrderResponse | null>(null)
  const [cancelTarget, setCancelTarget] = useState<OrderResponse | null>(null)

  const catalog = useStaffCatalog()
  const toDo = useStaffOrders({ open: true })
  const ofDay = useStaffOrders({ date: isToDo ? today : view })
  const orders = isToDo ? toDo : ofDay
  const confirmOrder = useConfirmOrder()

  const catalogById = useMemo(
    () => new Map((catalog.data ?? []).map((v) => [String(v.id), v])),
    [catalog.data],
  )

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase()
    const token = q.replace(/^#/, '')
    const isOpen = (o: OrderResponse) => !['DELIVERED', 'CANCELLED'].includes(o.status)
    const found = (orders.data ?? []).filter((o) => {
      if (statusFilter !== 'ALL' && o.status !== statusFilter) return false
      if (!q) return true
      return (
        String(o.id).toLowerCase().includes(token) ||
        o.dailyToken?.toLowerCase().includes(token) ||
        o.deliveryAddress.toLowerCase().includes(q) ||
        o.deliveryPincode.toLowerCase().includes(q) ||
        o.items.some((item) => item.vegetableName.toLowerCase().includes(q))
      )
    })
    // What still needs work comes first, the earliest round on top.
    return found.sort((a, b) => Number(isOpen(b)) - Number(isOpen(a)) || byRound(a, b))
  }, [orders.data, search, statusFilter])
  const list = useShowMore(filteredOrders, 12, `${view}|${statusFilter}|${search}`)

  const statusCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const o of orders.data ?? []) counts.set(o.status, (counts.get(o.status) ?? 0) + 1)
    return counts
  }, [orders.data])
  const toPack = statusCounts.get('CONFIRMED') ?? 0

  const handleConfirm = (order: OrderResponse) => {
    confirmOrder.mutate(order.id, {
      onSuccess: () => toast.success(t('orders.status.CONFIRMED')),
      onError: (err) => toast.error(toApiError(err).message),
    })
  }

  return (
    <PageShell>
      <Tabs defaultValue="orders" className="space-y-4">
        <PageHeader
          title={t('staff.orders.title')}
          count={orders.data?.length}
          breadcrumbs={[{ label: t('staff.groups.orders') }, { label: t('staff.orders.title') }]}
          tabs={
            <TabsList>
              <TabsTrigger value="orders">
                <ShoppingBag className="mr-1.5 size-4" aria-hidden />
                {t('staff.orders.listTab')}
              </TabsTrigger>
              <TabsTrigger value="board">
                <Truck className="mr-1.5 size-4" aria-hidden />
                {t('delivery.dispatchBoardBtn')}
              </TabsTrigger>
            </TabsList>
          }
          actions={
            <>
              <ShopAlertsButton />
              <Button
                type="button"
                size="sm"
                className="max-sm:px-2.5"
                onClick={() => setPackingMode(true)}
                data-testid="packing-mode-start"
              >
                <PackageCheck className="max-sm:hidden" aria-hidden />
                {t('staff.packing.start')}
                {toPack > 0 && ` (${toPack})`}
              </Button>
              <Input
                type="date"
                value={isToDo ? '' : view}
                onChange={(e) => setView(e.target.value || TO_DO)}
                aria-label={t('staff.orders.otherDay')}
                className="h-9 w-44 max-sm:w-38 max-sm:px-1 pointer-coarse:h-11"
              />
            </>
          }
        />

        <FilterChips
          // Room below: the bar under it starts a little higher than its first line.
          className="pb-2.5"
          label={t('staff.orders.view')}
          value={view}
          onChange={setView}
          options={[
            { value: TO_DO, label: t('staff.orders.toDo'), count: toDo.data?.length },
            { value: today, label: t('common.today') },
            { value: tomorrow, label: t('staff.orders.tomorrow') },
            ...(isToDo || view === today || view === tomorrow
              ? []
              : [{ value: view, label: fmtDate(view) }]),
          ]}
        />

        <TabsContent value="orders" className="mt-0 space-y-4">
          <StickyBar
            search={
              <SearchBox
                value={search}
                onChange={setSearch}
                placeholder={t('staff.orders.searchPlaceholder')}
              />
            }
          >
            <FilterChips
              label={t('common.status')}
              value={statusFilter}
              onChange={setStatusFilter}
              className="xl:flex-1"
              options={STATUS_FILTERS.map((status) => ({
                value: status,
                label: status === 'ALL' ? t('common.all') : t(`orders.status.${status}`),
                count:
                  status === 'ALL' ? (orders.data?.length ?? 0) : (statusCounts.get(status) ?? 0),
              }))}
            />
          </StickyBar>

          {orders.isPending || orders.isLoading ? (
            <CardGrid min="23rem">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="skeleton h-56 rounded-xl" />
              ))}
            </CardGrid>
          ) : orders.isError ? (
            <ErrorState onRetry={() => void orders.refetch()} />
          ) : filteredOrders.length === 0 ? (
            <EmptyState
              title={
                search || statusFilter !== 'ALL'
                  ? t('common.noResults')
                  : t(isToDo ? 'staff.orders.nothingToDo' : 'orders.noOrders')
              }
              actionLabel={search || statusFilter !== 'ALL' ? t('common.resetFilters') : undefined}
              onAction={() => {
                setSearch('')
                setStatusFilter('ALL')
              }}
            />
          ) : (
            <>
              <CardGrid min="23rem">
                {list.visible.map((order) => (
                  <StaffOrderCard
                    key={String(order.id)}
                    order={order}
                    catalogById={catalogById}
                    confirmPending={confirmOrder.isPending && confirmOrder.variables === order.id}
                    onConfirm={handleConfirm}
                    onPack={setPackTarget}
                    onAssign={setAssignTarget}
                    onCancel={setCancelTarget}
                  />
                ))}
              </CardGrid>
              <LoadMore
                shown={list.shown}
                total={list.total}
                hasMore={list.hasMore}
                onMore={list.showMore}
              />
            </>
          )}
        </TabsContent>

        <TabsContent value="board" className="mt-0 space-y-4">
          <StaffDeliveryBoardPanel
            date={view}
            open={isToDo}
            onRequestAssign={(orderId) => {
              const match = (orders.data ?? []).find((o) => String(o.id) === String(orderId))
              if (match) setAssignTarget(match)
            }}
          />
        </TabsContent>
      </Tabs>

      {packingMode && (
        <PackingMode orders={orders.data ?? []} onClose={() => setPackingMode(false)} />
      )}
      <PackOrderDialog
        order={packTarget}
        onClose={() => setPackTarget(null)}
        onPacked={setAssignTarget}
      />
      <AssignDeliveryDialog order={assignTarget} onClose={() => setAssignTarget(null)} />
      <CancelStaffOrderDialog order={cancelTarget} onClose={() => setCancelTarget(null)} />
    </PageShell>
  )
}
