import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { Phone, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Disclosure } from '@/components/Disclosure'
import { Field } from '@/components/Field'
import { FormMessage } from '@/components/FormMessage'
import { toApiError } from '@/lib/api'
import { accountApi } from '../api'
import { useAuthStore } from '../store'
import { normalizeRoles } from '../roles'
import { ChangePhoneForm } from './ChangePhoneForm'

/** Change phone and delete account: two rows for a settings list. The app sends no emails, so there is none to change. */
export function AccountSecuritySection() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  // The owner stops a worker's login, on the People page.
  const roles = normalizeRoles(user?.roles ?? [])
  const isWorker =
    !roles.includes('OWNER') && (roles.includes('STAFF') || roles.includes('DELIVERY'))

  // Delete account state
  const [deletePassword, setDeletePassword] = useState('')
  const [deleteConfirmText, setDeleteConfirmText] = useState('')
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [deleteLoading, setDeleteLoading] = useState(false)

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault()
    setDeleteError(null)
    if (!deletePassword) {
      setDeleteError(t('auth.currentPasswordRequired'))
      return
    }
    if (deleteConfirmText.trim() !== 'DELETE') {
      setDeleteError(t('accountSecurity.typeDeleteErr'))
      return
    }
    setDeleteLoading(true)
    try {
      const res = await accountApi.deleteAccount({
        currentPassword: deletePassword,
        confirmation: deleteConfirmText.trim(),
      })
      toast.success(res.message)
      logout()
      navigate('/login')
    } catch (err) {
      setDeleteError(toApiError(err).message)
    } finally {
      setDeleteLoading(false)
    }
  }

  return (
    <>
      <Disclosure
        icon={<Phone />}
        title={t('accountSecurity.changePhoneTitle')}
        hint={
          <>
            {t('accountSecurity.currentMobile')} <strong>{user?.phone ?? '—'}</strong>
          </>
        }
      >
        <ChangePhoneForm />
      </Disclosure>

      {!isWorker && (
        <Disclosure danger icon={<Trash2 />} title={t('accountSecurity.deleteTitle')}>
          <p className="text-muted-foreground text-sm">{t('accountSecurity.deleteDesc')}</p>
          <form onSubmit={handleDeleteAccount} className="space-y-3" noValidate>
            <Field id="delete-password" label={t('auth.currentPassword')}>
              <Input
                id="delete-password"
                type="password"
                autoComplete="current-password"
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
              />
            </Field>
            <Field id="delete-confirm" label={t('accountSecurity.typeDeleteLabel')}>
              <Input
                id="delete-confirm"
                autoComplete="off"
                placeholder="DELETE"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
              />
            </Field>
            {deleteError && <FormMessage tone="error">{deleteError}</FormMessage>}
            <Button type="submit" variant="destructive" loading={deleteLoading}>
              <Trash2 className="size-4" aria-hidden />
              {t('accountSecurity.deleteTitle')}
            </Button>
          </form>
        </Disclosure>
      )}
    </>
  )
}
