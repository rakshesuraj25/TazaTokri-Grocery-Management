import type { MouseEventHandler, ReactNode } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { LayoutDashboard, Package, ShoppingBag, Store, User } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { LanguageSwitcher } from '@/components/LanguageSwitcher'
import { ThemeSwitcher } from '@/components/ThemeSwitcher'
import { Logo } from '@/components/Logo'
import { RoleSwitcher } from '@/components/RoleSwitcher'
import { AssistantHost } from '@/features/assistant/components/AssistantHost'
import { ShopTomato } from '@/features/assistant/components/TomatoButton'
import { ProfilePicture } from '@/features/auth/components/ProfilePicture'
import { WorkHomeLink } from '@/features/auth/components/WorkHomeLink'
import { useAuthStore } from '@/features/auth/store'
import { canOrderOnline, workHomeOf } from '@/features/auth/workHome'
import { LegalFooter } from '@/features/legal/components/LegalFooter'
import { FlyToCart } from '@/features/cart/components/FlyToCart'
import { useCartStore } from '@/features/cart/store'
import { cartLink } from '@/features/catalog/useShopPanel'
import { dockBottom } from '@/lib/dock'
import { cn } from '@/lib/utils'

interface NavEntry {
  to: string
  state?: object
  onClick?: MouseEventHandler
  label: string
  active: boolean
  icon?: ReactNode
}

const CART_BUTTON =
  'touch-target bg-card border-border text-primary hover:border-primary/40 hover:bg-secondary flex shrink-0 items-center gap-1.5 rounded-[10px] border px-2.5 text-sm font-semibold transition-colors min-[390px]:px-3'

export function CustomerLayout() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const user = useAuthStore((s) => s.user)
  const cartCount = useCartStore(
    (s) =>
      s.items.reduce((acc, i) => acc + i.count, 0) + s.combos.reduce((acc, c) => acc + c.count, 0),
  )

  /** Pages that need a login send a guest there first, and back afterwards. */
  const needsLogin = (path: string) => (user ? path : `/login?next=${encodeURIComponent(path)}`)
  const shop: NavEntry = {
    to: '/shop',
    label: t('nav.shop'),
    active: pathname === '/' || pathname === '/shop',
  }
  const orders: NavEntry = {
    to: needsLogin('/shop/orders'),
    label: t('nav.orders'),
    active: pathname.startsWith('/shop/orders'),
  }
  // The owner's and staff's own accounts have no online orders: they get the way back to their work instead.
  const workHome = workHomeOf(user)
  const hasOrders = canOrderOnline(user)
  // Everybody may look into the cart; only the checkout needs a login.
  const cart: NavEntry = {
    ...cartLink(shop.active),
    label: t('nav.cart'),
    active: pathname.startsWith('/shop/checkout'),
  }
  const account: NavEntry = {
    to: needsLogin('/shop/account'),
    label: user ? t('nav.account') : t('auth.login'),
    active: pathname.startsWith('/shop/account') || pathname.startsWith('/shop/rewards'),
    icon: user && (
      <ProfilePicture
        name={user.fullName || user.phone || ''}
        picture={user.avatar}
        className="size-6 text-xs"
      />
    ),
  }

  const cartLabel = `${t('nav.cart')} (${cartCount})`
  const cartContents = (
    <>
      <ShoppingBag className="size-4.5" aria-hidden data-cart-target />
      <span className="hidden sm:inline">{t('nav.cart')}</span>
      {cartCount > 0 && (
        <span
          key={cartCount}
          className="animate-bump bg-primary text-primary-foreground money-num flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold"
        >
          {cartCount > 99 ? '99+' : cartCount}
        </span>
      )}
    </>
  )

  return (
    <div className="group/page storefront-theme bg-background text-foreground flex min-h-dvh flex-col">
      <header className="bg-card border-border sticky top-0 z-40 border-b">
        <div className="mx-auto flex h-14 max-w-[120rem] items-center justify-between gap-2 px-3 sm:px-4 lg:px-5 2xl:px-6">
          <Link to="/shop" className="touch-target flex shrink-0 items-center">
            {/* Small phones: basket mark only, so the dark mode button fits; the name stays for screen readers. */}
            <Logo size="sm" className="min-[400px]:hidden" wordmarkClassName="sr-only" />
            <Logo size="sm" className="hidden min-[400px]:inline-flex" />
          </Link>

          <nav className="hidden items-center gap-1 lg:flex" aria-label={t('nav.shop')}>
            {(hasOrders ? [shop, orders, account] : [shop, account]).map(
              ({ to, label, active, icon }) => (
                <Link
                  key={to}
                  to={to}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'touch-target inline-flex items-center gap-2 rounded-[10px] px-4 text-sm font-semibold whitespace-nowrap transition-colors',
                    active
                      ? 'bg-secondary text-primary'
                      : 'text-muted-foreground hover:bg-secondary/60 hover:text-primary',
                  )}
                >
                  {icon}
                  {label}
                </Link>
              ),
            )}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <div className="hidden lg:inline-flex">
              <RoleSwitcher />
            </div>
            <WorkHomeLink className="hidden md:inline-flex" />
            <ThemeSwitcher />
            <LanguageSwitcher />
            <Link
              to={cart.to}
              state={cart.state}
              onClick={cart.onClick}
              aria-label={cartLabel}
              className={CART_BUTTON}
            >
              {cartContents}
            </Link>
          </div>
        </div>
      </header>

      {/* Scrolls away on phones, so the search bar can stay right under the header. */}
      {user && user.roles.length > 1 && (
        <div className="border-border/60 bg-surface-subtle flex justify-center border-b px-3 py-1 lg:hidden">
          <RoleSwitcher />
        </div>
      )}

      <main className="w-full flex-1 pb-6">
        <Outlet />
      </main>
      {/* The space below keeps the links above the menu, and the cart bar, at the bottom of a phone. */}
      <LegalFooter className="pb-20 max-lg:px-20 group-has-data-cart-bar/page:pb-36 lg:pb-3 lg:max-xl:group-has-data-cart-bar/page:pb-24 xl:group-has-data-cart-bar/page:pb-3" />
      <AssistantHost />
      <FlyToCart />
      <ShopTomato />

      {/* Phone and tablet menu at the bottom of the screen */}
      <nav
        ref={dockBottom}
        data-testid="customer-mobile-nav"
        aria-label={t('nav.shop')}
        className="bg-card border-border fixed inset-x-0 bottom-0 z-40 border-t pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <div className="mx-auto grid max-w-3xl auto-cols-fr grid-flow-col">
          <BottomLink {...shop} icon={<Store className="size-5" aria-hidden />} />
          {!hasOrders && workHome ? (
            <BottomLink
              to={workHome.to}
              label={t(`workHome.short.${workHome.role}`)}
              active={false}
              className="text-primary font-bold"
              icon={<LayoutDashboard className="size-5" aria-hidden />}
            />
          ) : (
            <BottomLink {...orders} icon={<Package className="size-5" aria-hidden />} />
          )}
          <BottomLink
            {...cart}
            icon={
              <span className="relative" data-cart-target>
                <ShoppingBag className="size-5" aria-hidden />
                {cartCount > 0 && (
                  <span
                    key={cartCount}
                    className="animate-bump bg-tomato text-primary-foreground money-num absolute -top-1.5 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold"
                  >
                    {cartCount > 99 ? '99+' : cartCount}
                  </span>
                )}
              </span>
            }
          />
          <BottomLink {...account} icon={account.icon ?? <User className="size-5" aria-hidden />} />
        </div>
      </nav>
    </div>
  )
}

function BottomLink({
  to,
  state,
  onClick,
  label,
  active,
  icon,
  className,
}: {
  to: string
  state?: object
  onClick?: MouseEventHandler
  label: string
  active: boolean
  icon: ReactNode
  className?: string
}) {
  return (
    <Link
      to={to}
      state={state}
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex min-h-14 min-w-0 flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] transition-colors',
        active ? 'text-primary font-bold' : 'text-muted-foreground hover:text-primary font-medium',
        className,
      )}
    >
      {icon}
      <span className="max-w-full truncate">{label}</span>
    </Link>
  )
}
