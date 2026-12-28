import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router-dom'
import { LogIn, ShieldAlert } from 'lucide-react'
import { StatusPage } from '@/components/StatusPage'
import { Button } from '@/components/ui/button'
import { useLogout } from '@/features/auth/hooks'
import { useAuthStore } from '@/features/auth/store'

/**
 * Somebody opened a page that is not for their account. Often they only use the wrong one, so the page says which one it
 * is and offers another login, which then opens the page they wanted.
 */
export default function ForbiddenPage() {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)
  const { state } = useLocation() as { state: { from?: string } | null }
  const logout = useLogout(state?.from)

  const home = (
    <Button asChild size="lg" variant={user ? 'outline' : 'default'}>
      <Link to="/">{t('pages.goHome')}</Link>
    </Button>
  )
  return (
    <StatusPage
      icon={<ShieldAlert className="text-tomato size-10" aria-hidden />}
      title={t('pages.forbiddenTitle')}
      body={
        user
          ? t('pages.forbiddenAs', {
              name: user.fullName ?? user.phone ?? '',
              role: user.roles.map((role) => t(`roles.${role}`)).join(', '),
            })
          : t('pages.forbiddenBody')
      }
      action={
        user ? (
          <div className="flex w-full max-w-sm flex-col gap-3 sm:w-auto sm:max-w-none sm:flex-row">
            <Button size="lg" onClick={logout}>
              <LogIn aria-hidden />
              {t('pages.otherAccount')}
            </Button>
            {home}
          </div>
        ) : (
          home
        )
      }
    />
  )
}
