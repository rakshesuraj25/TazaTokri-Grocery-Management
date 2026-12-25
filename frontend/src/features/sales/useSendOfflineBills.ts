import { useCallback, useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { useAuthStore } from '@/features/auth/store'
import { catalogKeys } from '@/features/catalog/hooks'
import { inventoryKeys } from '@/features/inventory/hooks'
import { reportKeys } from '@/features/report/hooks'
import { useOnline } from '@/hooks/useOnline'
import { salesKeys } from './hooks'
import { sendOfflineBills, useOfflineBills } from './offlineBills'

const TRY_AGAIN_MS = 30_000

/** Sends bills, refreshes the numbers they change and says what happened. */
export function useSendBills() {
  const qc = useQueryClient()
  const { t } = useTranslation()
  return useCallback(
    async (clientRefs: string[], options?: { today?: boolean }) => {
      const result = await sendOfflineBills(clientRefs, options)
      if (result.saved > 0) {
        toast.success(t('staff.offline.sent', { count: result.saved }))
        for (const queryKey of [
          salesKeys.all,
          catalogKeys.all,
          inventoryKeys.all,
          reportKeys.all,
        ]) {
          void qc.invalidateQueries({ queryKey })
        }
      }
      if (result.refused > 0) {
        toast.error(t('staff.offline.refused', { count: result.refused }))
        void qc.invalidateQueries({ queryKey: catalogKeys.staffCatalog() })
      }
      return result
    },
    [qc, t],
  )
}

/**
 * Runs on every staff page: sends waiting bills as soon as there is internet. Only the bills of the
 * person who is signed in, because the server writes down who sold it.
 */
export function useAutoSendOfflineBills() {
  const online = useOnline()
  const bills = useOfflineBills()
  const userId = useAuthStore((s) => s.user?.userId ?? null)
  const send = useSendBills()

  const mine = bills
    .filter((b) => !b.problem && b.userId === userId)
    .map((b) => b.clientRef)
    .join(' ')

  useEffect(() => {
    if (!online || !mine) return
    const refs = mine.split(' ')
    // Not at once: a first try that got no answer may still be running on the server.
    const first = window.setTimeout(() => void send(refs), 3_000)
    const again = window.setInterval(() => void send(refs), TRY_AGAIN_MS)
    return () => {
      window.clearTimeout(first)
      window.clearInterval(again)
    }
  }, [online, mine, send])
}
