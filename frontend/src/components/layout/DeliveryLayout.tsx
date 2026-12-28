import { Outlet, Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { LogOut } from 'lucide-react'
import { LanguageSwitcher } from '@/components/LanguageSwitcher'
import { Logo } from '@/components/Logo'
import { RoleSwitcher } from '@/components/RoleSwitcher'
import { ThemeSwitcher } from '@/components/ThemeSwitcher'
import { Button } from '@/components/ui/button'
import { AssistantHost } from '@/features/assistant/components/AssistantHost'
import { StaffTomato } from '@/features/assistant/components/TomatoButton'
import { ProfilePicture } from '@/features/auth/components/ProfilePicture'
import { useLogout } from '@/features/auth/hooks'
import { useAuthStore } from '@/features/auth/store'

export function DeliveryLayout() {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)
  const logout = useLogout()
  const displayIdentity = user?.fullName || user?.phone

  return (
    <div className="delivery-theme bg-background text-foreground min-h-dvh">
      <header className="bg-card border-border sticky top-0 z-40 border-b">
        <div className="mx-auto flex h-14 max-w-[120rem] items-center justify-between gap-2 px-3 sm:px-4 lg:px-5 2xl:px-6">
          <Link to="/delivery" className="touch-target flex shrink-0 items-center">
            <Logo size="sm" className="sm:hidden" wordmarkClassName="sr-only" />
            <Logo size="sm" className="hidden sm:inline-flex" />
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
      </header>

      {user && user.roles.length > 1 && (
        <div className="border-border/60 bg-surface-subtle flex justify-center border-b px-3 py-1 lg:hidden">
          <RoleSwitcher />
        </div>
      )}

      <main>
        <Outlet />
      </main>
      <AssistantHost />
      <StaffTomato />
    </div>
  )
}
