import { useMemo } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  ArrowRight,
  ChevronRight,
  KeyRound,
  LogOut,
  Package,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Disclosure } from '@/components/Disclosure'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { PageShell } from '@/components/layout/PageShell'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { PageHeader } from '@/components/PageHeader'
import { Panel, Tile } from '@/components/Panel'
import { SectionHeader } from '@/components/SectionHeader'
import { ListSkeleton } from '@/components/Skeletons'
import { TextSizeSwitch } from '@/components/TextSizeSwitch'
import { StatusBadge } from '@/components/StatusBadge'
import { AccountSecuritySection } from '@/features/auth/components/AccountSecuritySection'
import { ChangePasswordForm } from '@/features/auth/components/ChangePasswordForm'
import { WorkAccountActions } from '@/features/auth/components/WorkAccountActions'
import { useLogout } from '@/features/auth/hooks'
import { useAuthStore } from '@/features/auth/store'
import { canOrderOnline, workHomeOf } from '@/features/auth/workHome'
import { SavedBasketsSection } from '@/features/baskets/components/SavedBasketsSection'
import { useCartStore } from '@/features/cart/store'
import { ProductShelf } from '@/features/catalog/components/ProductShelf'
import { useFavouritesStore } from '@/features/catalog/favouritesStore'
import { usePublicVegetables } from '@/features/catalog/hooks'
import { useMyLoyalty } from '@/features/loyalty/api'
import { AlertsCard } from '@/features/push/components/AlertsCard'
import { NotificationPreferencesCard } from '@/features/notifications/components/NotificationPreferencesCard'
import { useCustomerOrders } from '@/features/orders/hooks'
import { PhoneCheckCard } from '@/features/customer-help/components/PhoneCheckCard'
import { buildUsualVegetables, mapOrderItemsToCart } from '@/features/orders/orderAgain'
import { fmtDate } from '@/lib/dates'
import { cn } from '@/lib/utils'
import { AddressList } from '../components/AddressList'
import { ProfileCard } from '../components/ProfileCard'

const RECENT_ORDERS = 5
/** The server sends the orders in parts of this size. */
const ORDERS_PER_PAGE = 20

export default function AccountPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  // Orders, addresses, points and baskets belong to customer accounts; the server refuses all others
  const isCustomer = canOrderOnline(user)
  // Staff and riders open this page from their own menu too; the way back to their work is needed only in the shop
  const inShop = useLocation().pathname.startsWith('/shop')
  const logout = useLogout()
  const loyalty = useMyLoyalty(isCustomer)
  const catalog = usePublicVegetables()
  const pastOrders = useCustomerOrders(0, isCustomer)
  const addItem = useCartStore((s) => s.addItem)
  const favouriteIds = useFavouritesStore((s) => s.ids)

  const favourites = useMemo(
    () => (catalog.data ?? []).filter((v) => favouriteIds.includes(String(v.id))),
    [catalog.data, favouriteIds],
  )
  const usual = useMemo(
    () => buildUsualVegetables(pastOrders.data ?? [], catalog.data ?? [], 8),
    [pastOrders.data, catalog.data],
  )

  const orders = pastOrders.data ?? []
  const lastOrder = orders.find((o) => o.status !== 'CANCELLED')

  const handleOrderAgain = () => {
    if (!lastOrder || !catalog.data) return
    const { matched, skipped } = mapOrderItemsToCart(lastOrder.items, catalog.data)
    for (const item of matched) addItem(item)
    if (skipped.length > 0) {
      toast.info(t('orders.orderAgainPartial', { items: skipped.join(', ') }))
    } else if (matched.length > 0) {
      toast.success(t('orders.orderAgainAdded'))
    }
    if (matched.length > 0) navigate('/shop')
  }

  return (
    <PageShell>
      <PageHeader
        title={t('account.profileTitle')}
        actions={
          <Button variant="outline" size="sm" onClick={logout}>
            <LogOut className="size-4" aria-hidden />
            {t('common.logout')}
          </Button>
        }
      />

      <div
        className={cn(
          'grid grid-cols-1 items-start gap-4 lg:grid-cols-2',
          isCustomer && 'xl:grid-cols-3',
        )}
      >
        <div className="min-w-0 space-y-4">
          <ProfileCard>
            {isCustomer && (
              <div className="grid auto-cols-fr grid-flow-col gap-2">
                <Tile
                  to="/shop/orders"
                  label={t('account.count.orders')}
                  value={orders.length < ORDERS_PER_PAGE ? orders.length : `${ORDERS_PER_PAGE}+`}
                />
                {loyalty.data?.enabled && (
                  <Tile
                    to="/shop/rewards"
                    label={t('account.count.points')}
                    value={loyalty.data.balance}
                    tone="warning"
                  />
                )}
                <Tile label={t('account.count.favourites')} value={favourites.length} />
              </div>
            )}
            {lastOrder && catalog.data && (
              <Button size="sm" onClick={handleOrderAgain} className="w-full">
                <RotateCcw aria-hidden />
                {t('orders.orderAgain')} (#{lastOrder.id})
              </Button>
            )}
          </ProfileCard>

          {isCustomer ? (
            <Panel
              title={t('orders.title')}
              icon={<Package className="text-primary" aria-hidden />}
              action={
                <Button asChild variant="ghost" size="sm" className="text-primary -my-1.5">
                  <Link to="/shop/orders">
                    {t('common.viewAll')}
                    <ArrowRight className="size-3.5" aria-hidden />
                  </Link>
                </Button>
              }
            >
              {pastOrders.isPending ? (
                <ListSkeleton rows={3} />
              ) : pastOrders.isError ? (
                <ErrorState onRetry={() => void pastOrders.refetch()} />
              ) : orders.length === 0 ? (
                <EmptyState
                  compact
                  title={t('orders.noOrders')}
                  description={t('orders.noOrdersHint')}
                  actionLabel={t('nav.shop')}
                  actionTo="/shop"
                />
              ) : (
                <ul className="divide-border/70 -my-2 divide-y">
                  {orders.slice(0, RECENT_ORDERS).map((order) => (
                    <li key={String(order.id)}>
                      <Link
                        to={`/shop/orders/${order.id}`}
                        className="hover:bg-secondary/60 -mx-2 flex min-h-12 items-center gap-2 rounded-lg px-2 py-2 transition-colors"
                      >
                        <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="font-bold">#{order.id}</span>
                          <StatusBadge kind="order" status={order.status} />
                          <span className="text-muted-foreground text-xs">
                            {fmtDate(order.deliveryDate)}
                          </span>
                        </span>
                        <MoneyDisplay
                          trimZeroPaise
                          value={order.finalTotal ?? order.estimatedTotal}
                          className="shrink-0 font-bold"
                        />
                        <ChevronRight
                          className="text-muted-foreground size-4 shrink-0"
                          aria-hidden
                        />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          ) : (
            inShop && (
              <Card className="space-y-3 p-4">
                <p className="text-sm">
                  {t(
                    workHomeOf(user)?.role === 'DELIVERY'
                      ? 'workHome.noticeRider'
                      : 'workHome.noticeText',
                  )}
                </p>
                <WorkAccountActions />
              </Card>
            )
          )}
        </div>

        {isCustomer && (
          <div className="min-w-0 space-y-4">
            <AddressList />
            <PhoneCheckCard />
          </div>
        )}

        <div className={cn('min-w-0 space-y-4', isCustomer && 'lg:max-xl:col-span-2')}>
          {isCustomer ? (
            <>
              <AlertsCard />
              <NotificationPreferencesCard />
            </>
          ) : (
            user?.roles.includes('DELIVERY') && <AlertsCard rider />
          )}
          <Panel
            title={t('account.securityTitle')}
            icon={<ShieldCheck className="text-primary" aria-hidden />}
          >
            <TextSizeSwitch />
            <div className="-my-1">
              <Disclosure icon={<KeyRound />} title={t('auth.changePasswordTitle')}>
                <ChangePasswordForm />
              </Disclosure>
              <AccountSecuritySection />
            </div>
          </Panel>
        </div>
      </div>

      {isCustomer && (
        <>
          <section className="space-y-3">
            <SectionHeader title={t('baskets.sectionTitle')} />
            <SavedBasketsSection onBasketLoaded={() => navigate('/shop')} />
          </section>

          {usual.length > 0 && <ProductShelf title={t('shop.yourUsual')} vegetables={usual} />}
          {favourites.length > 0 && (
            <ProductShelf title={t('shop.favourites')} vegetables={favourites} />
          )}
        </>
      )}
    </PageShell>
  )
}
