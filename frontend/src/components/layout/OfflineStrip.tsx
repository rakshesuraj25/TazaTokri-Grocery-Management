import { WifiOff } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router-dom'
import { useOnline } from '@/hooks/useOnline'

/** These pages keep working without internet and say so themselves. */
const SAY_IT_THEMSELVES = /^\/(staff\/sale|delivery)/

/** One line at the top of every page while the phone has no internet: what stands below may be old. */
export function OfflineStrip() {
  const { t } = useTranslation()
  const online = useOnline()
  const { pathname } = useLocation()
  if (online || SAY_IT_THEMSELVES.test(pathname)) return null

  return (
    <p
      role="status"
      data-testid="offline-strip"
      className="bg-turmeric-light text-turmeric-foreground flex items-center justify-center gap-2 px-4 py-2 text-center text-sm font-semibold print:hidden"
    >
      <WifiOff className="size-4 shrink-0" aria-hidden />
      {t('common.offlineStrip')}
    </p>
  )
}
