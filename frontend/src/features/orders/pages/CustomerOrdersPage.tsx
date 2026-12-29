import { Fragment, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, ChevronRight, Package, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { FilterChips, SearchBox } from '@/components/Filters'
import { CardGrid, PageShell, StickyBar } from '@/components/layout/PageShell'
import { LoadMore } from '@/components/LoadMore'
import { EstimatedAmount, MoneyDisplay } from '@/components/MoneyDisplay'
import { PageHeader } from '@/components/PageHeader'
import { ListSkeleton } from '@/components/Skeletons'
import { StatusBadge } from '@/components/StatusBadge'
import { VegetableImage } from '@/components/VegetableImage'
import { useCartStore } from '@/features/cart/store'
import { usePublicVegetables } from '@/features/catalog/hooks'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { useVegetableName } from '@/hooks/useVegetableName'
import { fmtDate } from '@/lib/dates'
import { cn } from '@/lib/utils'
import { matchesVegetableSearch } from '@/utils/vegetable-search'
import { OrderStatusStepper } from '../components/OrderStatusStepper'
import { useCustomerOrderHistory } from '../hooks'
import { customerDeliveryLabel, customerPaymentLabel } from '../customerStatusLabels'
import { mapOrderItemsToCart } from '../orderAgain'
import { isRunning } from '../runningOrder'
import type { OrderResponse } from '../types'
import { useOrderLiveUpdates } from '../useOrderLiveUpdates'

type OrderFilterTab = 'ALL' | 'ACTIVE' | 'DELIVERED' | 'CANCELLED'

const MATCHES: Record<OrderFilterTab, (order: OrderResponse) => boolean> = {
  ALL: () => true,
  ACTIVE: isRunning,
  DELIVERED: (order) => order.status === 'DELIVERED',
  CANCELLED: (order) => order.status === 'CANCELLED',
}

/** Vegetable names shown on a card before "+3 more". */
const NAMES_SHOWN = 5
const PHOTOS_SHOWN = 6

function OrderCard({
  order,
  searched,
  onOrderAgain,
}: {
  order: OrderResponse
  /** English names of the vegetables that were searched for. */
  searched: Set<string>
  onOrderAgain?: () => void
}) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const labels = [customerPaymentLabel(order, t), customerDeliveryLabel(order, t)].filter(
    (label) => label !== null,
  )
  // What was searched for comes first, so it is never hidden behind "+3 more".
  const items = [
    ...order.items.filter((item) => searched.has(item.vegetableName)),
    ...order.items.filter((item) => !searched.has(item.vegetableName)),
  ]
  const more = items.length - NAMES_SHOWN

  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-lg leading-tight font-extrabold">#{order.id}</h2>
            <StatusBadge kind="order" status={order.status} />
          </div>
          <p className="text-muted-foreground text-sm">
            {t('orders.deliveryDate', { date: fmtDate(order.deliveryDate) })}
          </p>
        </div>
        {order.finalTotal !== null ? (
          <MoneyDisplay
            trimZeroPaise
            value={order.finalTotal}
            className="font-display shrink-0 text-lg leading-tight font-extrabold"
          />
        ) : (
          <EstimatedAmount
            trimZeroPaise
            value={order.estimatedTotal}
            className="font-display shrink-0 text-lg leading-tight font-extrabold"
          />
        )}
      </div>

      {items.length > 0 && (
        <p className="line-clamp-2 text-sm break-words">
          {items.slice(0, NAMES_SHOWN).map((item, index) => (
            <Fragment key={`${item.vegetableId}-${index}`}>
              {index > 0 && ', '}
              {searched.has(item.vegetableName) ? (
                <strong>{name({ nameEn: item.vegetableName })}</strong>
              ) : (
                name({ nameEn: item.vegetableName })
              )}
            </Fragment>
          ))}
          {more > 0 && (
            <span className="text-muted-foreground"> {t('orders.moreItems', { count: more })}</span>
          )}
        </p>
      )}

      {isRunning(order) ? (
        <OrderStatusStepper status={order.status} />
      ) : (
        <div aria-hidden className="flex flex-wrap gap-1.5">
          {items.slice(0, PHOTOS_SHOWN).map((item, index) => (
            <VegetableImage
              key={`${item.vegetableId}-${index}`}
              nameEn={item.vegetableName}
              alt=""
              size="sm"
            />
          ))}
        </div>
      )}

      <div className="border-border/70 mt-auto flex flex-wrap items-center gap-2 border-t pt-3">
        {labels.map((label) => (
          <Badge key={label} variant="outline">
            {label}
          </Badge>
        ))}
        <div className="ml-auto flex items-center gap-2">
          {onOrderAgain && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="pointer-coarse:h-11"
              onClick={onOrderAgain}
            >
              <RotateCcw className="size-3.5" aria-hidden />
              {t('orders.orderAgain')}
            </Button>
          )}
          <Button asChild size="sm" variant="secondary" className="pointer-coarse:h-11">
            <Link to={`/shop/orders/${order.id}`}>
              {t('orders.viewDetails')}
              <ChevronRight className="size-3.5" aria-hidden />
            </Link>
          </Button>
        </div>
      </div>
    </Card>
  )
}

export default function CustomerOrdersPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [tab, setTab] = useState<OrderFilterTab>('ALL')
  const [search, setSearch] = useState('')
  const words = useDebouncedValue(search.trim())
  const orders = useCustomerOrderHistory(words)
  const catalog = usePublicVegetables()
  const addItem = useCartStore((s) => s.addItem)

  const list = useMemo(() => orders.data?.pages.flat() ?? [], [orders.data])
  useOrderLiveUpdates('customer', list.some(isRunning))
  const filtered = useMemo(() => list.filter(MATCHES[tab]), [list, tab])
  const searched = useMemo(() => {
    const names = words ? list.flatMap((order) => order.items.map((i) => i.vegetableName)) : []
    return new Set(
      [...new Set(names)].filter((nameEn) => matchesVegetableSearch({ nameEn }, words)),
    )
  }, [list, words])

  const handleOrderAgain = (order: OrderResponse) => {
    if (!catalog.data) return
    const { matched, skipped } = mapOrderItemsToCart(order.items, catalog.data)
    for (const item of matched) addItem(item)
    if (skipped.length > 0) {
      toast.info(t('orders.orderAgainPartial', { items: skipped.join(', ') }))
    } else if (matched.length > 0) {
      toast.success(t('orders.orderAgainAdded'))
    }
    if (matched.length > 0) navigate('/shop')
  }

  // True while the list still belongs to the search before this one.
  const isOldList = orders.isPlaceholderData
  // Only without a search may these take the whole page: the search box must stay while someone types.
  const wholePage = !words && !isOldList

  if (wholePage && orders.isPending) {
    return (
      <PageShell>
        <ListSkeleton rows={4} />
      </PageShell>
    )
  }

  if (wholePage && orders.isError && list.length === 0) {
    return (
      <PageShell>
        <ErrorState onRetry={() => void orders.refetch()} />
      </PageShell>
    )
  }

  if (wholePage && list.length === 0) {
    return (
      <PageShell>
        <EmptyState
          icon={<Package className="size-8" aria-hidden />}
          headingLevel="h1"
          title={t('orders.noOrders')}
          description={t('orders.noOrdersHint')}
          actionLabel={t('nav.shop')}
          actionTo="/shop"
        />
      </PageShell>
    )
  }

  // While older orders are still on the server the counts would be too low, so they stay hidden.
  const count = (key: OrderFilterTab) =>
    orders.hasNextPage || isOldList ? undefined : list.filter(MATCHES[key]).length

  return (
    <PageShell>
      <PageHeader
        title={t('orders.title')}
        serif
        actions={
          <Button asChild variant="outline" size="sm" className="pointer-coarse:h-11">
            <Link to="/shop">
              {t('nav.shop')}
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </Button>
        }
      />

      <StickyBar
        search={
          <SearchBox value={search} onChange={setSearch} placeholder={t('orders.searchHint')} />
        }
      >
        <FilterChips
          label={t('orders.title')}
          value={tab}
          onChange={setTab}
          options={[
            { value: 'ALL', label: t('common.all'), count: count('ALL') },
            { value: 'ACTIVE', label: t('orders.filterActive'), count: count('ACTIVE') },
            { value: 'DELIVERED', label: t('orders.status.DELIVERED'), count: count('DELIVERED') },
            { value: 'CANCELLED', label: t('orders.status.CANCELLED'), count: count('CANCELLED') },
          ]}
        />
      </StickyBar>

      {orders.isError && list.length === 0 ? (
        <ErrorState onRetry={() => void orders.refetch()} />
      ) : filtered.length === 0 && (orders.isPending || isOldList) ? (
        <ListSkeleton rows={4} />
      ) : filtered.length === 0 && !orders.hasNextPage ? (
        <EmptyState
          title={t('common.noResults')}
          description={words ? t('shop.noSearchMatchHint') : undefined}
          actionLabel={t('common.resetFilters')}
          onAction={() => {
            setSearch('')
            setTab('ALL')
          }}
        />
      ) : (
        <CardGrid min="22rem" className={cn('transition-opacity', isOldList && 'opacity-60')}>
          {filtered.map((order) => (
            <OrderCard
              key={String(order.id)}
              order={order}
              searched={searched}
              onOrderAgain={
                catalog.data && order.items.length > 0 ? () => handleOrderAgain(order) : undefined
              }
            />
          ))}
        </CardGrid>
      )}

      {!isOldList && (
        <LoadMore
          shown={filtered.length}
          hasMore={orders.hasNextPage}
          onMore={() => void orders.fetchNextPage()}
          loading={orders.isFetchingNextPage}
          failed={orders.isFetchNextPageError}
        />
      )}
    </PageShell>
  )
}
