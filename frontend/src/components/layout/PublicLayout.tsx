import { Outlet, Link } from 'react-router-dom'
import { OfflineStrip } from '@/components/layout/OfflineStrip'
import { useTranslation } from 'react-i18next'
import { LanguageSwitcher } from '@/components/LanguageSwitcher'
import { ThemeSwitcher } from '@/components/ThemeSwitcher'
import { Logo } from '@/components/Logo'
import { Button } from '@/components/ui/button'
import { LegalFooter } from '@/features/legal/components/LegalFooter'

export function PublicLayout() {
  const { t } = useTranslation()
  return (
    <div className="storefront-theme bg-background text-foreground min-h-screen">
      <header className="bg-card/90 border-border sticky top-0 z-40 border-b backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-3 sm:gap-3 sm:px-4">
          <Link to="/" className="touch-target flex shrink-0 items-center">
            {/* Phones: basket mark only, so the theme, language and log-in buttons fit; the name stays for screen readers. */}
            <Logo size="sm" className="sm:hidden" wordmarkClassName="sr-only" />
            <Logo size="md" showDevanagari className="hidden sm:inline-flex" />
          </Link>
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-3">
            <ThemeSwitcher />
            <LanguageSwitcher />
            <Button asChild size="sm" className="touch-target px-4">
              <Link to="/login">{t('auth.login')}</Link>
            </Button>
          </div>
        </div>
      </header>
      <main>
        <OfflineStrip />
        <Outlet />
      </main>
      {/* Room for the tomato, so that it never covers the last links. */}
      <LegalFooter className="pb-20 max-lg:px-20 lg:pb-3" />
    </div>
  )
}
