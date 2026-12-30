import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router-dom'
import { PackageCheck, ShoppingBag, Truck } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { FilterChips, FilterSelect, SearchBox } from '@/components/Filters'
import { CardGrid, PageShell, StickyBar } from '@/components/layout/PageShell'
import { LoadMore } from '@/components/LoadMore'
import { PageHeader } from '@/components/PageHeader'
import { useStaffCatalog } from '@/features/catalog/hooks'
import { StaffDeliveryBoardPanel } from '@/features/delivery/components/StaffDeliveryBoardPanel'
import { ShopAlertsButton } from '@/features/push/components/ShopAlertsButton'
import { useShowMore } from '@/hooks/useShowMore'
import { toApiError } from '@/lib/api'
import { addDaysIST, fmtDate, todayIST } from '@/lib/dates'
import { cn } from '@/lib/utils'
import { useConfirmOrder, useStaffOrders } from '../hooks'
import { useOrderLiveUpdates } from '../useOrderLiveUpdates'
import { byDay, ORDER_SORTS, saveSort, savedSort, sortOrders, type OrderSort } from '../orderList'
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

/** What the shop does next, step by step. A list of open orders has no delivered or cancelled ones. */
const OPEN_STEPS: OrderStatus[] = ['PLACED', 'CONFIRMED', 'PACKED', 'OUT_FOR_DELIVERY']
const ALL_STEPS: OrderStatus[] = [...OPEN_STEPS, 'DELIVERED', 'CANCELLED']
const NEEDS_US: OrderStatus[] = ['PLACED', 'CONFIRMED']

export default function StaffOrdersPage() {
  const { t } = useTranslation()
  useOrderLiveUpdates('ops')
  const today = todayIST()
  const tomorrow = addDaysIST(today, 1)
  const yesterday = addDaysIST(today, -1)
  // 'TO_DO' shows every open order, whatever its day: one placed at night is for tomorrow and must not be missed.
  // Day and step stand in the address, so going back to this page or loading it again keeps them.
  const [params, setParams] = useSearchParams()
  const view = /^\d{4}-\d{2}-\d{2}$/.test(params.get('day') ?? '') ? params.get('day')! : TO_DO
  const isToDo = view === TO_DO
  const steps = isToDo ? OPEN_STEPS : ALL_STEPS
  const statusFilter: StatusFilter = steps.find((step) => step === params.get('step')) ?? 'ALL'
  const choose = (day: string, step: StatusFilter) =>
    setParams(
      { ...(day !== TO_DO && { day }), ...(step !== 'ALL' && { step }) },
      { replace: true, preventScrollReset: true },
    )
  const setView = (day: string) => choose(day, statusFilter)
  const setStatusFilter = (step: StatusFilter) => choose(view, step)
  const [tab, setTab] = useState('orders')
  const [sort, setSort] = useState<OrderSort>(savedSort)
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
    return sortOrders(found, sort)
  }, [orders.data, search, statusFilter, sort])
  const list = useShowMore(filteredOrders, 12, `${view}|${statusFilter}|${search}|${sort}`)
  // Several days in one list: each day gets its own heading.
  const days = isToDo && sort === 'DELIVERY' ? byDay(list.visible) : []
  const dayName = (day: string) =>
    day === today
      ? t('common.today')
      : day === tomorrow
        ? t('staff.orders.tomorrow')
        : day && day < today
          ? t('staff.orders.lateDay', { day: fmtDate(day) })
          : day && fmtDate(day)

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

  const cards = (part: OrderResponse[]) => (
    <CardGrid min="23rem">
      {part.map((order) => (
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
  )

  return (
    <PageShell>
      <Tabs value={tab} onValueChange={setTab} className="space-y-4">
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
            </>
          }
        />

        {/* Which day, and in which order. Room below: the bar under it starts a little higher than its first line. */}
        <div className="grid grid-cols-2 items-center gap-2 pb-2.5 md:flex">
          <FilterChips
            className="max-md:col-span-2 md:flex-1"
            label={t('staff.orders.view')}
            value={view}
            onChange={setView}
            options={[
              { value: TO_DO, label: t('staff.orders.toDo'), count: toDo.data?.length },
              { value: today, label: t('common.today') },
              { value: tomorrow, label: t('staff.orders.tomorrow') },
              { value: yesterday, label: t('staff.orders.yesterday') },
              ...([TO_DO, today, tomorrow, yesterday].includes(view)
                ? []
                : [{ value: view, label: fmtDate(view) }]),
            ]}
          />
          <Input
            type="date"
            value={isToDo ? '' : view}
            onChange={(e) => setView(e.target.value || TO_DO)}
            aria-label={t('staff.orders.otherDay')}
            className="h-10 min-w-0 px-2 md:w-40 pointer-coarse:h-11"
          />
          {tab === 'orders' && (
            <FilterSelect
              label={t('common.sort')}
              value={sort}
              onChange={(next) => {
                setSort(next)
                saveSort(next)
              }}
              className="min-w-0"
              options={ORDER_SORTS.map((value) => ({
                value,
                label: t(`staff.orders.sort.${value}`),
              }))}
            />
          )}
        </div>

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
              options={[
                { value: 'ALL', label: t('common.all'), count: orders.data?.length ?? 0 },
                ...steps.map((step) => ({
                  value: step,
                  label: t(`staff.orders.next.${step}`),
                  count: statusCounts.get(step) ?? 0,
                  isWaiting: NEEDS_US.includes(step) && Boolean(statusCounts.get(step)),
                })),
              ]}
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
              {days.length > 1
                ? days.map(({ day, orders: part }) => (
                    <section key={day} aria-label={dayName(day)} className="space-y-2.5">
                      <h2
                        className={cn(
                          'font-display border-border/70 flex items-baseline gap-2 border-b pb-1 text-base font-bold',
                          day < today && 'text-destructive',
                        )}
                        data-testid="order-day"
                      >
                        {dayName(day)}
                        <span className="text-muted-foreground text-sm font-semibold">
                          {filteredOrders.filter((o) => (o.deliveryDate ?? '') === day).length}
                        </span>
                      </h2>
                      {cards(part)}
                    </section>
                  ))
                : cards(list.visible)}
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
