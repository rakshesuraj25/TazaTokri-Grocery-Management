import { useTranslation } from 'react-i18next'
import { Bell, BellRing } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { useAlerts } from '../useAlerts'

/** On the orders page and the owner's help page: what the shop must know rings on this phone, also when the app is closed. */
export function ShopAlertsButton() {
  const { t } = useTranslation()
  const { state, busy, toggle } = useAlerts(true)
  if (state === 'checking') return null

  const on = state === 'on'
  const handleClick = () => {
    if (on || state === 'off') void toggle()
    else toast.info(t(`alerts.${state}`))
  }
  const label = t(on ? 'alerts.shopOn' : 'alerts.shopOff')
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      aria-pressed={on}
      aria-label={label}
      title={label}
      loading={busy}
      onClick={handleClick}
      data-testid="shop-alerts"
    >
      {!busy && (on ? <BellRing className="text-primary" aria-hidden /> : <Bell aria-hidden />)}
      <span className="max-sm:hidden">{label}</span>
    </Button>
  )
}
