import { Moon, Sunrise } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { hoursText } from '@/features/settings/deliveryDay'

/** Morning or evening round with its hours. Shows nothing for an order that was promised only a day. */
export function RoundBadge({ from, to }: { from?: string | null; to?: string | null }) {
  const { t } = useTranslation()
  if (!from || !to) return null
  const Icon = from < '12:00' ? Sunrise : Moon
  return (
    <Badge variant="secondary" className="gap-1" data-testid="round-badge">
      <Icon className="size-3" aria-hidden />
      {hoursText(from, to, t)}
    </Badge>
  )
}
