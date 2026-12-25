import { useTranslation } from 'react-i18next'
import { BellRing } from 'lucide-react'
import { Panel } from '@/components/Panel'
import { Switch } from '@/components/ui/switch'
import { useAlerts } from '../useAlerts'

/** News about the customer's own order on this phone. `onlyWhenOff`: an offer that goes away once it is taken. */
export function AlertsCard({ onlyWhenOff = false }: { onlyWhenOff?: boolean }) {
  const { t } = useTranslation()
  const { state, busy, toggle } = useAlerts(false)
  if (state === 'checking' || (onlyWhenOff && state !== 'off')) return null

  const canSwitch = state === 'on' || state === 'off'
  return (
    <Panel
      title={t('alerts.myTitle')}
      description={t('alerts.myHint')}
      icon={<BellRing className="text-primary" aria-hidden />}
      action={
        canSwitch ? (
          <Switch
            checked={state === 'on'}
            disabled={busy}
            onCheckedChange={() => void toggle()}
            aria-label={t('alerts.myTitle')}
          />
        ) : undefined
      }
      data-testid="alerts-card"
    >
      {!canSwitch && (
        <p className="bg-turmeric-light text-turmeric-foreground rounded-lg px-3 py-2 text-sm">
          {t(`alerts.${state}`)}
        </p>
      )}
    </Panel>
  )
}
