import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { MessageCircle } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Field } from '@/components/Field'
import { FormMessage } from '@/components/FormMessage'
import { buildWaMeUrl } from '@/features/notifications/whatsappTemplates'
import { useShopWhatsApp } from '@/features/shop-contact/hooks'
import { translateApiErrorMessage } from '@/lib/i18nFormatters'
import { accountApi } from '../api'
import { normalizeRoles } from '../roles'
import { useAuthStore } from '../store'
import type { PhoneUpdateResponse } from '../types'

const WAITING_NUMBER = ['account', 'waiting-number'] as const

interface Asked {
  newPhone: string
  /** Empty when the shop sends the code by hand. */
  challengeToken: string
  devOtp?: string | null
}

/**
 * Changes the number a person logs in with. A code goes to the new number; without paid messages the shop sends it by
 * WhatsApp, which can take a while, so the person may leave the page and come back. The owner needs no code.
 */
export function ChangePhoneForm() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const setUser = useAuthStore((s) => s.setUser)
  const isOwner = useAuthStore((s) => normalizeRoles(s.user?.roles ?? []).includes('OWNER'))
  const waiting = useQuery({
    queryKey: WAITING_NUMBER,
    queryFn: async () => (await accountApi.waitingNumber()) ?? null,
    enabled: !isOwner,
  })

  const [asked, setAsked] = useState<Asked | null>(null)
  const [newPhone, setNewPhone] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const open: Asked | null =
    asked ?? (waiting.data ? { newPhone: waiting.data.newPhone, challengeToken: '' } : null)

  const run = async (work: () => Promise<void>) => {
    setError(null)
    setSaving(true)
    try {
      await work()
    } catch (err) {
      setError(translateApiErrorMessage(err, t))
    } finally {
      setSaving(false)
    }
  }

  const numberChanged = (res: PhoneUpdateResponse) => {
    setUser(
      {
        userId: res.user.id,
        fullName: res.user.fullName,
        phone: res.user.phone,
        roles: normalizeRoles(res.user.roles),
        avatar: res.user.avatar,
        expiresInMinutes: res.expiresInMinutes,
      },
      res.token,
    )
    toast.success(t('accountSecurity.numberChanged', { phone: res.user.phone }))
    setAsked(null)
    setNewPhone('')
    setPassword('')
    setCode('')
    queryClient.setQueryData(WAITING_NUMBER, null)
    // The shop has just proved the new number.
    void queryClient.invalidateQueries({ queryKey: ['customer-help', 'my-phone'] })
  }

  const handleAsk = (e: FormEvent) => {
    e.preventDefault()
    if (!/^[6-9]\d{9}$/.test(newPhone)) {
      setError(t('auth.invalidIndianMobile'))
      return
    }
    if (!password) {
      setError(t('auth.currentPasswordRequired'))
      return
    }
    void run(async () => {
      const body = { newPhone, currentPassword: password }
      if (isOwner) {
        numberChanged(await accountApi.updateOwnerPhone(body))
        return
      }
      const res = await accountApi.requestPhoneVerification(body)
      setAsked({ newPhone, challengeToken: res.challengeToken ?? '', devOtp: res.devOtp })
      setPassword('')
    })
  }

  const handleConfirm = (e: FormEvent) => {
    e.preventDefault()
    if (!open) return
    if (!/^\d{6}$/.test(code)) {
      setError(t('auth.otpSixDigits'))
      return
    }
    void run(async () => {
      const { newPhone: target, challengeToken } = open
      numberChanged(
        await accountApi.confirmPhoneChange({ newPhone: target, otp: code, challengeToken }),
      )
    })
  }

  const handleCancel = () =>
    void run(async () => {
      if (open && !open.challengeToken) await accountApi.withdrawNumber()
      queryClient.setQueryData(WAITING_NUMBER, null)
      setAsked(null)
      setCode('')
    })

  if (!open) {
    return (
      <form onSubmit={handleAsk} className="space-y-3" noValidate>
        <Field id="new-phone" label={t('accountSecurity.newMobileLabel')}>
          <Input
            id="new-phone"
            type="tel"
            inputMode="numeric"
            placeholder={t('account.newPhone')}
            value={newPhone}
            // A pasted number can be "+91 98765 43210": keep the last ten digits.
            onChange={(e) => setNewPhone(e.target.value.replace(/\D/g, '').slice(-10))}
          />
        </Field>
        <Field id="phone-current-password" label={t('auth.currentPassword')}>
          <Input
            id="phone-current-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        {error && <FormMessage tone="error">{error}</FormMessage>}
        <Button type="submit" loading={saving}>
          {isOwner ? t('staff.users.updateOwnerPhone') : t('auth.sendVerificationCode')}
        </Button>
      </form>
    )
  }

  return (
    <form onSubmit={handleConfirm} className="space-y-3" noValidate>
      {!open.challengeToken && <ShopSendsCode newPhone={open.newPhone} />}
      {open.devOtp && (
        <p className="text-muted-foreground font-mono text-xs">
          {t('auth.devOtpLabel')}: <strong>{open.devOtp}</strong>
        </p>
      )}
      <Field id="phone-otp" label={t('accountSecurity.codeForTarget', { target: open.newPhone })}>
        <Input
          id="phone-otp"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          placeholder={t('auth.enterSixDigitCode')}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
        />
      </Field>
      {error && <FormMessage tone="error">{error}</FormMessage>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={saving}>
          {t('accountSecurity.verifyAndUpdateBtn')}
        </Button>
        <Button type="button" variant="outline" disabled={saving} onClick={handleCancel}>
          {t('common.cancel')}
        </Button>
      </div>
    </form>
  )
}

function ShopSendsCode({ newPhone }: { newPhone: string }) {
  const { t } = useTranslation()
  const shopNumber = useShopWhatsApp()

  return (
    <div className="bg-secondary/60 space-y-2 rounded-lg p-3 text-sm" data-testid="number-waiting">
      <p>{t('accountSecurity.shopSendsCode', { phone: newPhone })}</p>
      {shopNumber && (
        <Button
          asChild
          variant="outline"
          size="sm"
          className="h-auto min-h-11 w-full py-2 whitespace-normal"
        >
          <a
            href={buildWaMeUrl(
              shopNumber,
              t('accountSecurity.askShopMessage', { phone: newPhone }),
            )}
            target="_blank"
            rel="noopener noreferrer"
          >
            <MessageCircle aria-hidden />
            {t('auth.askShopButton')}
          </a>
        </Button>
      )}
    </div>
  )
}
