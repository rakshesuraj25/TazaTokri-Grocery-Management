import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  ArrowRight,
  Award,
  ChevronRight,
  KeyRound,
  LogOut,
  MapPin,
  Package,
  Plus,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Disclosure } from '@/components/Disclosure'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { PageShell } from '@/components/layout/PageShell'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { PageHeader } from '@/components/PageHeader'
import { Panel } from '@/components/Panel'
import { SectionHeader } from '@/components/SectionHeader'
import { ListSkeleton } from '@/components/Skeletons'
import { StatusBadge } from '@/components/StatusBadge'
import { AccountSecuritySection } from '@/features/auth/components/AccountSecuritySection'
import { ChangePasswordForm } from '@/features/auth/components/ChangePasswordForm'
import { OwnerName } from '@/features/auth/components/OwnerName'
import { WorkAccountActions } from '@/features/auth/components/WorkAccountActions'
import { useLogout } from '@/features/auth/hooks'
import { useAuthStore } from '@/features/auth/store'
import { canOrderOnline, workHomeOf } from '@/features/auth/workHome'
import { SavedBasketsSection } from '@/features/baskets/components/SavedBasketsSection'
import { useCartStore } from '@/features/cart/store'
import { ProductShelf } from '@/features/catalog/components/ProductShelf'
import { useFavouritesStore } from '@/features/catalog/favouritesStore'
import { usePublicVegetables } from '@/features/catalog/hooks'
import { AlertsCard } from '@/features/push/components/AlertsCard'
import { NotificationPreferencesCard } from '@/features/notifications/components/NotificationPreferencesCard'
import { useCustomerOrders } from '@/features/orders/hooks'
import { PhoneCheckCard } from '@/features/customer-help/components/PhoneCheckCard'
import { buildUsualVegetables, mapOrderItemsToCart } from '@/features/orders/orderAgain'
import { isPincodeServiceable } from '@/lib/businessRules'
import { fmtDate } from '@/lib/dates'
import { cn } from '@/lib/utils'
import { AddAddressDialog } from '../components/AddAddressDialog'
import { useCustomerAddresses } from '../hooks'

const RECENT_ORDERS = 5

export default function AccountPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  // Orders, addresses, points and baskets belong to customer accounts; the server refuses all others
  const isCustomer = canOrderOnline(user)
  const logout = useLogout()
  const addresses = useCustomerAddresses(isCustomer)
  const catalog = usePublicVegetables()
  const pastOrders = useCustomerOrders(0, isCustomer)
  const addItem = useCartStore((s) => s.addItem)
  const favouriteIds = useFavouritesStore((s) => s.ids)
  const [addOpen, setAddOpen] = useState(false)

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
  const displayName = user?.fullName || user?.phone || t(`roles.${user?.roles[0] ?? 'CUSTOMER'}`)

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
        title={t('nav.account')}
        serif
        actions={
          <Button variant="outline" size="sm" onClick={logout} className="pointer-coarse:h-11">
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
          <Card className="flex flex-wrap items-center gap-3 p-4">
            <span
              aria-hidden
              className="bg-primary text-primary-foreground font-display flex size-12 shrink-0 items-center justify-center rounded-full text-lg font-bold"
            >
              {displayName.trim().charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              {user?.roles.includes('OWNER') ? (
                <OwnerName name={displayName} />
              ) : (
                <h2 className="text-base leading-tight font-bold break-words">{displayName}</h2>
              )}
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                {user?.phone && (
                  <span className="text-muted-foreground money-num text-sm">{user.phone}</span>
                )}
                {user?.roles
                  .filter((role) => role !== 'CUSTOMER')
                  .map((role) => (
                    <Badge key={role} variant="secondary">
                      {t(`roles.${role}`)}
                    </Badge>
                  ))}
              </div>
            </div>
            {lastOrder && catalog.data && (
              <Button
                size="sm"
                onClick={handleOrderAgain}
                className="max-sm:w-full pointer-coarse:h-11"
              >
                <RotateCcw className="size-4" aria-hidden />
                {t('orders.orderAgain')} (#{lastOrder.id})
              </Button>
            )}
          </Card>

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
          )}
        </div>

        {isCustomer && (
          <div className="min-w-0 space-y-4">
            <Panel
              title={t('addresses.title')}
              icon={<MapPin className="text-primary" aria-hidden />}
              action={
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setAddOpen(true)}
                  className="pointer-coarse:h-11"
                >
                  <Plus className="size-4" aria-hidden />
                  {t('addresses.add')}
                </Button>
              }
            >
              {addresses.isPending ? (
                <ListSkeleton rows={2} />
              ) : addresses.isError ? (
                <ErrorState onRetry={() => void addresses.refetch()} />
              ) : (addresses.data ?? []).length === 0 ? (
                <p className="text-muted-foreground text-sm">{t('checkout.noAddress')}</p>
              ) : (
                <ul className="divide-border/70 -my-2.5 divide-y">
                  {(addresses.data ?? []).map((address) => (
                    <li key={String(address.id)} className="space-y-0.5 py-2.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="text-sm font-bold break-words">{address.label}</span>
                        {address.defaultAddress && (
                          <Badge variant="secondary">{t('addresses.defaultBadge')}</Badge>
                        )}
                        {!isPincodeServiceable(address.pincode) && (
                          <Badge variant="destructive">{t('addresses.invalidPincode')}</Badge>
                        )}
                      </div>
                      <p className="text-muted-foreground text-sm break-words">
                        {address.line1}
                        {address.line2 ? `, ${address.line2}` : ''} — {address.pincode}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Link to="/shop/rewards" className="block">
              <Card className="card-press flex items-center gap-3 p-4">
                <span
                  aria-hidden
                  className="bg-turmeric-light text-turmeric-foreground flex size-10 shrink-0 items-center justify-center rounded-lg"
                >
                  <Award className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-base leading-tight font-bold">
                    {t('account.rewardsTitle')}
                  </span>
                  <span className="text-muted-foreground block text-sm">
                    {t('account.rewardsHint')}
                  </span>
                </span>
                <ChevronRight className="text-muted-foreground size-4 shrink-0" aria-hidden />
              </Card>
            </Link>
          </div>
        )}

        <div className={cn('min-w-0 space-y-4', isCustomer && 'lg:max-xl:col-span-2')}>
          {isCustomer && (
            <>
              <PhoneCheckCard />
              <AlertsCard />
              <NotificationPreferencesCard />
            </>
          )}
          <Panel
            title={t('account.securityTitle')}
            icon={<ShieldCheck className="text-primary" aria-hidden />}
          >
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

          <AddAddressDialog open={addOpen} onClose={() => setAddOpen(false)} />
        </>
      )}
    </PageShell>
  )
}
