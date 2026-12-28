import { useTranslation } from 'react-i18next'
import { BellRing } from 'lucide-react'
import { Panel } from '@/components/Panel'
import { Switch } from '@/components/ui/switch'
import { useAlerts } from '../useAlerts'

interface AlertsCardProps {
  /** An offer that goes away once it is taken. */
  onlyWhenOff?: boolean
  /** A rider hears of deliveries, a customer of their own order. */
  rider?: boolean
}

/** News for the person who is signed in, on this phone. */
export function AlertsCard({ onlyWhenOff = false, rider = false }: AlertsCardProps) {
  const { t } = useTranslation()
  const title = t(rider ? 'alerts.riderTitle' : 'alerts.myTitle')
  const { state, busy, toggle } = useAlerts(false)
  if (state === 'checking' || (onlyWhenOff && state !== 'off')) return null

  const canSwitch = state === 'on' || state === 'off'
  return (
    <Panel
      title={title}
      description={t(rider ? 'alerts.riderHint' : 'alerts.myHint')}
      icon={<BellRing className="text-primary" aria-hidden />}
      action={
        canSwitch ? (
          <Switch
            checked={state === 'on'}
            disabled={busy}
            onCheckedChange={() => void toggle()}
            aria-label={title}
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
