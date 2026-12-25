import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { useAuthStore } from '@/features/auth/store'
import { toApiError } from '@/lib/api'
import { device, type AlertState } from './device'

export function useAlerts(forShop: boolean) {
  const { t, i18n } = useTranslation()
  const userId = useAuthStore((s) => s.user?.userId)
  const [state, setState] = useState<AlertState>('checking')
  const [busy, setBusy] = useState(false)
  const language = i18n.language

  useEffect(() => {
    if (userId == null) return
    let current = true
    device
      .check(userId, language, forShop)
      .then((s) => current && setState(s))
      .catch(() => current && setState('unsupported'))
    return () => {
      current = false
    }
  }, [userId, language, forShop])

  const toggle = async () => {
    if (userId == null || busy) return
    setBusy(true)
    try {
      setState(
        state === 'on'
          ? await device.switchOff()
          : await device.switchOn(userId, language, forShop),
      )
    } catch (err) {
      toast.error(toApiError(err).message || t('alerts.failed'))
    } finally {
      setBusy(false)
    }
  }

  return { state, busy, toggle }
}
