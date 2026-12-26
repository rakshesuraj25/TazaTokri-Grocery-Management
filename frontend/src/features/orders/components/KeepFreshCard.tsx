import { useTranslation } from 'react-i18next'
import { Leaf } from 'lucide-react'
import { Panel } from '@/components/Panel'
import { useVegetableName } from '@/hooks/useVegetableName'
import { addDaysIST, todayIST } from '@/lib/dates'
import { keepFresh } from '../keepFresh'
import type { OrderResponse } from '../types'

/** After that the vegetables are eaten, and the tips are only in the way. */
const DAYS_SHOWN = 4

/** How to keep the vegetables of a delivered order good, only for what is in it. */
export function KeepFreshCard({ order }: { order: OrderResponse }) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  if (order.status !== 'DELIVERED' || order.items.length === 0) return null
  if (order.deliveryDate < addDaysIST(todayIST(), -DAYS_SHOWN)) return null

  return (
    <Panel title={t('keepFresh.title')} icon={<Leaf className="text-primary" aria-hidden />}>
      <ul className="grid grid-cols-1 gap-x-8 gap-y-3 xl:grid-cols-2">
        {keepFresh(order.items.map((item) => item.vegetableName)).map(({ way, names }) => (
          <li key={way} className="text-sm">
            <p className="leading-snug font-semibold break-words">
              {names.map((nameEn) => name({ nameEn })).join(', ')}
            </p>
            <p className="text-muted-foreground">{t(`keepFresh.way.${way}`)}</p>
          </li>
        ))}
      </ul>
    </Panel>
  )
}
