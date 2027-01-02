import { Outlet, Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Bike, LogOut, User, Wallet } from 'lucide-react'
import { FirstDayGuide } from '@/components/FirstDayGuide'
import { LanguageSwitcher } from '@/components/LanguageSwitcher'
import { BarLogo } from '@/components/Logo'
import { RoleSwitcher } from '@/components/RoleSwitcher'
import { ThemeSwitcher } from '@/components/ThemeSwitcher'
import { Zari } from '@/components/brand/Zari'
import { Button } from '@/components/ui/button'
import { AssistantHost } from '@/features/assistant/components/AssistantHost'
import { StaffTomato } from '@/features/assistant/components/TomatoButton'
import { ProfilePicture } from '@/features/auth/components/ProfilePicture'
import { useLogout } from '@/features/auth/hooks'
import { useAuthStore } from '@/features/auth/store'
import { useNewDeliveryAlert } from '@/features/delivery/useNewDeliveryAlert'
import { useOrderLiveUpdates } from '@/features/orders/useOrderLiveUpdates'
import { BottomBar } from './BottomBar'

export function DeliveryLayout() {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)
  const logout = useLogout()
  const displayIdentity = user?.fullName || user?.phone
  const { pathname } = useLocation()
  // On every page of the rider, so a new delivery is never missed.
  useOrderLiveUpdates('ops')
  const openStops = useNewDeliveryAlert()

  return (
    <div className="delivery-theme bg-background text-foreground min-h-dvh [--tabbar:calc(4rem+env(safe-area-inset-bottom))] md:[--tabbar:0px]">
      <header className="dark on-green bg-background sticky top-0 z-40">
        <div className="mx-auto flex h-14 max-w-[120rem] items-center justify-between gap-2 px-3 pb-2 sm:px-4 lg:px-5 2xl:px-6">
          <Link to="/delivery" className="touch-target flex shrink-0 items-center">
            <BarLogo />
          </Link>

          <div className="flex items-center gap-1 sm:gap-2">
            <div className="hidden lg:inline-flex">
              <RoleSwitcher />
            </div>
            <ThemeSwitcher />
            <LanguageSwitcher />
            {/* On phones there is room for one of the two; the profile page has the log out button too. */}
            {displayIdentity && (
              <Link
                to="/delivery/profile"
                aria-label={`${t('account.profileTitle')}: ${displayIdentity}`}
                title={t('account.profileTitle')}
                className="touch-target hover:bg-secondary flex items-center justify-center gap-2 rounded-lg md:px-2"
              >
                <ProfilePicture name={displayIdentity} picture={user?.avatar} />
                <span className="hidden max-w-40 truncate text-sm font-medium md:inline">
                  {displayIdentity}
                </span>
              </Link>
            )}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={logout}
              title={t('common.logout')}
              className="touch-target text-muted-foreground hover:text-tomato hidden px-2 sm:inline-flex"
            >
              <LogOut className="size-4" aria-hidden />
              <span className="sr-only lg:not-sr-only">{t('common.logout')}</span>
            </Button>
          </div>
        </div>
        <Zari />
      </header>

      {user && user.roles.length > 1 && (
        <div className="border-border/60 bg-surface-subtle flex justify-center border-b px-3 py-1 lg:hidden">
          <RoleSwitcher />
        </div>
      )}

      <main className="max-md:pb-24">
        <FirstDayGuide />
        <Outlet />
      </main>
      <AssistantHost />
      <StaffTomato />
      <BottomBar
        testId="rider-mobile-nav"
        label={t('bar.main')}
        className="md:hidden"
        items={[
          {
            to: '/delivery',
            label: t('bar.deliveries'),
            icon: <Bike aria-hidden />,
            active: pathname === '/delivery',
            count: openStops,
          },
          {
            to: '/delivery/day',
            label: t('bar.myDay'),
            icon: <Wallet aria-hidden />,
            active: pathname === '/delivery/day',
          },
          {
            to: '/delivery/profile',
            label: t('bar.me'),
            icon: <User aria-hidden />,
            active: pathname === '/delivery/profile',
          },
        ]}
      />
    </div>
  )
}
