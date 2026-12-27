import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { Mail, Phone, Trash2 } from 'lucide-react'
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

/** Change phone, change email, delete account: three rows for a settings list. */
export function AccountSecuritySection() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  // The owner stops a worker's login, on the People page.
  const roles = normalizeRoles(user?.roles ?? [])
  const isWorker =
    !roles.includes('OWNER') && (roles.includes('STAFF') || roles.includes('DELIVERY'))

  const [currentEmail, setCurrentEmail] = useState<string | null>(null)

  // Change email state
  const [emailStep, setEmailStep] = useState<'request' | 'confirm'>('request')
  const [newEmail, setNewEmail] = useState('')
  const [emailPassword, setEmailPassword] = useState('')
  const [emailChallengeToken, setEmailChallengeToken] = useState('')
  const [emailOtp, setEmailOtp] = useState('')
  const [emailDevOtp, setEmailDevOtp] = useState<string | null>(null)
  const [emailError, setEmailError] = useState<string | null>(null)
  const [emailLoading, setEmailLoading] = useState(false)

  // Delete account state
  const [deletePassword, setDeletePassword] = useState('')
  const [deleteConfirmText, setDeleteConfirmText] = useState('')
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [deleteLoading, setDeleteLoading] = useState(false)

  useEffect(() => {
    let active = true
    accountApi
      .getProfile()
      .then((profile) => {
        if (active) setCurrentEmail(profile.email)
      })
      .catch(() => {
        // Non-blocking profile fetch
      })
    return () => {
      active = false
    }
  }, [])

  const handleRequestEmailVerification = async (e: React.FormEvent) => {
    e.preventDefault()
    setEmailError(null)
    const trimmed = newEmail.trim()
    if (!trimmed || !trimmed.includes('@')) {
      setEmailError(t('accountSecurity.invalidEmail'))
      return
    }
    if (!emailPassword) {
      setEmailError(t('auth.currentPasswordRequired'))
      return
    }
    setEmailLoading(true)
    try {
      const res = await accountApi.requestEmailVerification({
        newEmail: trimmed,
        currentPassword: emailPassword,
      })
      setEmailChallengeToken(res.challengeToken ?? '')
      setEmailDevOtp(res.devOtp ?? null)
      setEmailStep('confirm')
      toast.info(res.message)
    } catch (err) {
      setEmailError(toApiError(err).message)
    } finally {
      setEmailLoading(false)
    }
  }

  const handleConfirmEmailChange = async (e: React.FormEvent) => {
    e.preventDefault()
    setEmailError(null)
    if (!/^\d{6}$/.test(emailOtp.trim())) {
      setEmailError(t('auth.otpSixDigits'))
      return
    }
    setEmailLoading(true)
    try {
      const res = await accountApi.confirmEmailChange({
        newEmail: newEmail.trim(),
        otp: emailOtp.trim(),
        challengeToken: emailChallengeToken,
      })
      setCurrentEmail(res.user.email)
      toast.success(res.message)
      setEmailStep('request')
      setNewEmail('')
      setEmailPassword('')
      setEmailOtp('')
      setEmailChallengeToken('')
      setEmailDevOtp(null)
    } catch (err) {
      setEmailError(toApiError(err).message)
    } finally {
      setEmailLoading(false)
    }
  }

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

      <Disclosure
        icon={<Mail />}
        title={t('accountSecurity.changeEmailTitle')}
        hint={
          <>
            {t('accountSecurity.currentEmail')}{' '}
            <strong>{currentEmail ?? t('accountSecurity.notSet')}</strong>
          </>
        }
      >
        {emailStep === 'request' ? (
          <form onSubmit={handleRequestEmailVerification} className="space-y-3" noValidate>
            <Field id="new-email" label={t('accountSecurity.newEmailLabel')}>
              <Input
                id="new-email"
                type="email"
                autoComplete="email"
                placeholder="name@example.com"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
              />
            </Field>
            <Field id="email-current-password" label={t('auth.currentPassword')}>
              <Input
                id="email-current-password"
                type="password"
                autoComplete="current-password"
                value={emailPassword}
                onChange={(e) => setEmailPassword(e.target.value)}
              />
            </Field>
            {emailError && <FormMessage tone="error">{emailError}</FormMessage>}
            <Button type="submit" loading={emailLoading}>
              {t('auth.sendVerificationCode')}
            </Button>
          </form>
        ) : (
          <form onSubmit={handleConfirmEmailChange} className="space-y-3" noValidate>
            {emailDevOtp && (
              <p className="text-muted-foreground font-mono text-xs">
                {t('auth.devOtpLabel')}: <strong>{emailDevOtp}</strong>
              </p>
            )}
            <Field id="email-otp" label={t('accountSecurity.codeForTarget', { target: newEmail })}>
              <Input
                id="email-otp"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder={t('auth.enterSixDigitCode')}
                value={emailOtp}
                onChange={(e) => setEmailOtp(e.target.value)}
              />
            </Field>
            {emailError && <FormMessage tone="error">{emailError}</FormMessage>}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" loading={emailLoading}>
                {t('accountSecurity.verifyAndUpdateBtn')}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setEmailStep('request')
                  setEmailOtp('')
                  setEmailError(null)
                }}
              >
                {t('common.cancel')}
              </Button>
            </div>
          </form>
        )}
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
