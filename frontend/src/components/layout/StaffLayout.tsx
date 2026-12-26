import { useEffect, useState } from 'react'
import { Outlet, Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  ChevronRight,
  KeyRound,
  LogOut,
  Menu,
  Monitor,
  PanelLeftClose,
  PanelLeftOpen,
  Store,
} from 'lucide-react'
import { LanguageSwitcher } from '@/components/LanguageSwitcher'
import { AssistantButton, AssistantHost } from '@/features/assistant/components/AssistantButton'
import { ThemeSwitcher } from '@/components/ThemeSwitcher'
import { Logo, LogoMark } from '@/components/Logo'
import { RoleSwitcher } from '@/components/RoleSwitcher'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useAuthStore } from '@/features/auth/store'
import { useLogout } from '@/features/auth/hooks'
import { useWaitingWork } from '@/features/orders/waitingWork'
import { useAutoSendOfflineBills } from '@/features/sales/useSendOfflineBills'
import { ChangePasswordDialog } from '@/features/auth/components/ChangePasswordDialog'
import { ProfilePicture } from '@/features/auth/components/ProfilePicture'
import { cn } from '@/lib/utils'
import { StaffChromeContext } from './staffChrome'
import { StaffMenu } from './StaffMenu'
import { findGroup, findOpenPage, useStaffNav } from './staffNav'

const SIDEBAR_STORAGE_KEY = 'tazatokri.sidebar.collapsed'

function getInitialCollapsed(): boolean {
  if (typeof window === 'undefined') return false
  try {
    const saved = window.localStorage.getItem(SIDEBAR_STORAGE_KEY)
    if (saved === 'true') return true
    if (saved === 'false') return false
  } catch {
    // ignore storage restrictions
  }
  return window.innerWidth < 1024
}

export function StaffLayout() {
  const { t } = useTranslation()
  const location = useLocation()
  const user = useAuthStore((s) => s.user)
  const logout = useLogout()
  const { groups, pages } = useStaffNav()
  useAutoSendOfflineBills()
  const somethingWaits = useWaitingWork().length > 0
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [collapsed, setCollapsed] = useState<boolean>(getInitialCollapsed)
  const [passwordOpen, setPasswordOpen] = useState(false)
  const [searchRequest, setSearchRequest] = useState(0)

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(collapsed))
    } catch {
      // ignore storage restrictions
    }
  }, [collapsed])

  // Ctrl+K (or Cmd+K) goes to the menu search from any staff page.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k') return
      event.preventDefault()
      if (window.innerWidth < 768) setDrawerOpen(true)
      else setCollapsed(false)
      setSearchRequest((n) => n + 1)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const displayIdentity = user?.fullName || user?.phone || t('app.staffArea')
  const primaryRole = user?.roles[0]
  const openPage = findOpenPage(pages, location.pathname)
  const section = findGroup(groups, openPage)
  const SectionIcon = section?.icon

  const accountButtons = [
    {
      icon: KeyRound,
      label: t('auth.changePasswordTitle'),
      hover: 'hover:text-primary',
      onClick: () => {
        setDrawerOpen(false)
        setPasswordOpen(true)
      },
    },
    {
      icon: LogOut,
      label: t('common.logout'),
      hover: 'hover:text-tomato',
      onClick: () => {
        setDrawerOpen(false)
        logout()
      },
    },
  ].map(({ icon: Icon, label, hover, onClick }) => (
    <Tooltip key={label}>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onClick}
          aria-label={label}
          className={cn(
            'text-muted-foreground size-9 shrink-0 rounded-lg pointer-coarse:size-11',
            hover,
          )}
        >
          <Icon aria-hidden />
        </Button>
      </TooltipTrigger>
      <TooltipContent side={collapsed ? 'right' : 'top'}>{label}</TooltipContent>
    </Tooltip>
  ))

  /** The picture and name open the person's own profile. */
  const identity = (isShort: boolean) => (
    <Link
      to="/staff/profile"
      onClick={() => setDrawerOpen(false)}
      aria-label={`${t('account.profileTitle')}: ${displayIdentity}`}
      title={t('account.profileTitle')}
      className={cn(
        'hover:bg-secondary flex min-h-11 min-w-0 items-center gap-2 rounded-lg transition-colors',
        isShort ? 'w-11 justify-center' : '-ml-1 flex-1 px-1',
      )}
    >
      <ProfilePicture name={displayIdentity} picture={user?.avatar} />
      {!isShort && (
        <span className="min-w-0 flex-1">
          <span className="text-foreground block truncate text-xs font-bold">
            {displayIdentity}
          </span>
          {primaryRole && (
            <span className="text-muted-foreground block truncate text-[11px]">
              {t(`roles.${primaryRole}`)}
            </span>
          )}
        </span>
      )}
    </Link>
  )

  return (
    <div className="admin-theme bg-background text-foreground flex min-h-dvh">
      {/* Side menu from tablets up. It stays on screen; only its own list scrolls. */}
      <aside
        data-testid="staff-sidebar"
        data-collapsed={collapsed ? 'true' : 'false'}
        className={cn(
          'bg-card border-border sticky top-0 hidden h-dvh shrink-0 flex-col border-r md:flex',
          collapsed ? 'w-16' : 'w-60',
        )}
      >
        <div
          className={cn(
            'border-border flex h-14 shrink-0 items-center border-b',
            collapsed ? 'justify-center px-1' : 'justify-between pr-2 pl-3',
          )}
        >
          <Link
            to="/staff"
            aria-label={t('app.name')}
            className="touch-target flex items-center justify-center"
          >
            {collapsed ? <LogoMark size="sm" decorative /> : <Logo size="sm" showDevanagari />}
          </Link>
          {!collapsed && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setCollapsed(true)}
                  aria-label={t('staff.sidebar.collapse')}
                  className="text-muted-foreground hover:text-primary size-9 rounded-lg pointer-coarse:size-11"
                >
                  <PanelLeftClose aria-hidden />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="right">{t('staff.sidebar.collapse')}</TooltipContent>
            </Tooltip>
          )}
        </div>

        <StaffMenu
          collapsed={collapsed}
          focusRequest={collapsed ? 0 : searchRequest}
          onExpand={() => {
            setCollapsed(false)
            setSearchRequest((n) => n + 1)
          }}
        />

        <div
          className={cn(
            'border-border flex shrink-0 items-center border-t',
            collapsed ? 'flex-col gap-1 py-2' : 'gap-2 px-3 py-2',
          )}
        >
          {collapsed ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setCollapsed(false)}
                  aria-label={t('staff.sidebar.expand')}
                  className="text-muted-foreground hover:text-primary size-9 rounded-lg pointer-coarse:size-11"
                >
                  <PanelLeftOpen aria-hidden />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="right">{t('staff.sidebar.expand')}</TooltipContent>
            </Tooltip>
          ) : null}
          {identity(collapsed)}
          {accountButtons}
        </div>
      </aside>

      {/* The window is the only thing that scrolls, so the bar below can stay at the top of the screen. */}
      <div className="flex min-w-0 flex-1 flex-col overflow-x-clip">
        <header className="bg-card border-border sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b px-3 sm:px-4 lg:px-5 2xl:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setDrawerOpen(true)}
              aria-label={t('staff.sidebar.openMenu')}
              className="text-foreground relative -ml-2 shrink-0 rounded-lg md:hidden"
            >
              <Menu className="size-5" aria-hidden />
              {somethingWaits && (
                <span
                  data-testid="menu-dot"
                  className="bg-tomato ring-card absolute top-2 right-2 size-2.5 rounded-full ring-2"
                />
              )}
            </Button>
            <Link
              to="/staff"
              className="touch-target flex shrink-0 items-center gap-1.5 md:hidden"
              aria-label={t('app.name')}
            >
              <LogoMark size="sm" decorative />
            </Link>

            <div className="hidden min-w-0 items-center gap-1.5 sm:flex">
              <span
                data-tone={section?.tone ?? 'leaf'}
                className="bg-tone-light text-tone-ink inline-flex min-w-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold"
              >
                {SectionIcon && <SectionIcon className="size-3.5 shrink-0" aria-hidden />}
                <span className="truncate">{section?.heading ?? t('app.staffArea')}</span>
              </span>
              {openPage?.label !== section?.heading && (
                <>
                  <ChevronRight
                    className="text-muted-foreground/60 size-3.5 shrink-0"
                    aria-hidden
                  />
                  <span className="text-foreground font-display truncate text-sm font-bold">
                    {openPage?.label ?? t('app.name')}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <div className="hidden items-center xl:flex">
              <Button asChild variant="ghost" size="sm" className="text-muted-foreground">
                <Link to="/shop">
                  <Store aria-hidden />
                  {t('staff.sidebar.viewShop')}
                </Link>
              </Button>
              <Button asChild variant="ghost" size="sm" className="text-muted-foreground">
                <Link to="/display/prices">
                  <Monitor aria-hidden />
                  {t('staff.sidebar.priceBoard')}
                </Link>
              </Button>
            </div>

            <RoleSwitcher />
            <AssistantButton labelFrom="lg" />
            <ThemeSwitcher />
            <LanguageSwitcher />
          </div>
        </header>

        <main data-tone={section?.tone ?? 'leaf'} className="flex-1 pb-8">
          <StaffChromeContext.Provider value={{ icon: SectionIcon }}>
            <Outlet />
            <AssistantHost />
          </StaffChromeContext.Provider>
        </main>
      </div>

      {/* Phone menu */}
      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent side="left" className="admin-theme flex w-[86vw] max-w-xs flex-col gap-0 p-0">
          <SheetHeader className="border-border shrink-0 border-b px-4 py-3">
            <SheetTitle className="flex items-center justify-between">
              <Logo size="sm" showDevanagari />
              {primaryRole && (
                <Badge variant="secondary" className="text-[11px]">
                  {t(`roles.${primaryRole}`)}
                </Badge>
              )}
            </SheetTitle>
          </SheetHeader>

          <StaffMenu onNavigate={() => setDrawerOpen(false)} focusRequest={searchRequest} />

          <div className="border-border grid shrink-0 grid-cols-2 gap-1 border-t px-3 py-1.5">
            {[
              { to: '/shop', icon: Store, label: t('staff.sidebar.viewShop') },
              { to: '/display/prices', icon: Monitor, label: t('staff.sidebar.priceBoard') },
            ].map(({ to, icon: Icon, label }) => (
              <Link
                key={to}
                to={to}
                onClick={() => setDrawerOpen(false)}
                className="touch-target text-muted-foreground hover:bg-secondary hover:text-primary flex items-center gap-2 rounded-lg px-3 text-sm font-medium"
              >
                <Icon className="size-4 shrink-0" aria-hidden />
                <span className="truncate">{label}</span>
              </Link>
            ))}
          </div>
          <div className="border-border flex shrink-0 items-center gap-2 border-t px-4 py-2">
            {identity(false)}
            {accountButtons}
          </div>
        </SheetContent>
      </Sheet>

      <ChangePasswordDialog open={passwordOpen} onOpenChange={setPasswordOpen} />
    </div>
  )
}
