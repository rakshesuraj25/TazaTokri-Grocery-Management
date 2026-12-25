import { useTranslation } from 'react-i18next'
import { MessageCircle, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Panel } from '@/components/Panel'
import { fmtDateTime } from '@/lib/dates'
import { toApiError } from '@/lib/api'
import { useNotificationPreferences, useUpdateNotificationPreferences } from '../hooks'
import type { NotificationLanguage } from '../types'

const LANGUAGES: Array<{ code: NotificationLanguage; label: string }> = [
  { code: 'EN', label: 'English' },
  { code: 'MR', label: 'मराठी' },
  { code: 'HI', label: 'हिंदी' },
]

export function NotificationPreferencesCard() {
  const { t } = useTranslation()
  const prefsQuery = useNotificationPreferences()
  const updatePrefs = useUpdateNotificationPreferences()

  const prefs = prefsQuery.data
  const optIn = Boolean(prefs?.whatsappOptIn)
  const currentLang: NotificationLanguage = prefs?.preferredLanguage ?? 'EN'

  const handleToggleOptIn = (nextOptIn: boolean) => {
    updatePrefs.mutate(
      {
        whatsappOptIn: nextOptIn,
        preferredLanguage: currentLang,
      },
      {
        onSuccess: () => {
          toast.success(
            nextOptIn
              ? t('notifications.optInSaved', {
                  defaultValue: 'WhatsApp order notifications enabled',
                })
              : t('notifications.optOutSaved', {
                  defaultValue: 'WhatsApp order notifications disabled',
                }),
          )
        },
        onError: (err) => toast.error(toApiError(err).message),
      },
    )
  }

  const handleSelectLanguage = (lang: NotificationLanguage) => {
    updatePrefs.mutate(
      {
        whatsappOptIn: optIn,
        preferredLanguage: lang,
      },
      {
        onSuccess: () => {
          toast.success(
            t('notifications.languageSaved', {
              defaultValue: 'Notification language updated',
            }),
          )
        },
        onError: (err) => toast.error(toApiError(err).message),
      },
    )
  }

  return (
    <Panel
      title={t('notifications.title')}
      icon={<MessageCircle className="text-primary" aria-hidden />}
      description={t('notifications.description')}
      action={
        <Switch
          checked={optIn}
          disabled={updatePrefs.isPending}
          onCheckedChange={handleToggleOptIn}
          aria-label={t('notifications.toggleAria')}
        />
      }
      data-testid="notification-preferences-card"
    >
      <div className="border-border/70 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t pt-3">
        <p className="text-sm font-semibold">{t('notifications.preferredLanguage')}</p>
        <div
          className="flex flex-wrap gap-1.5"
          role="radiogroup"
          aria-label={t('notifications.preferredLanguage')}
        >
          {LANGUAGES.map((l) => {
            const active = currentLang === l.code
            return (
              <Button
                key={l.code}
                type="button"
                role="radio"
                aria-checked={active}
                size="sm"
                variant={active ? 'default' : 'outline'}
                disabled={updatePrefs.isPending}
                onClick={() => handleSelectLanguage(l.code)}
                className="rounded-full pointer-coarse:h-11"
              >
                {l.label}
              </Button>
            )
          })}
        </div>
      </div>
      {prefs?.consentTimestamp && (
        <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
          <ShieldCheck className="size-3.5 shrink-0" aria-hidden />
          {t('notifications.consentRecordedAt', { date: fmtDateTime(prefs.consentTimestamp) })}
        </p>
      )}
    </Panel>
  )
}
