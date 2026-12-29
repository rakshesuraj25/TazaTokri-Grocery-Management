import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { useMyDeliveryOrders } from './hooks'

/** Announces a delivery that arrives while the app is open. Returns how many are still to be done. */
export function useNewDeliveryAlert(): number {
  const { t } = useTranslation()
  const { data } = useMyDeliveryOrders()
  const known = useRef<Set<string> | null>(null)

  useEffect(() => {
    if (!data) return
    const ids = data.map((order) => String(order.orderId))
    const fresh = known.current ? ids.filter((id) => !known.current!.has(id)) : []
    known.current = new Set(ids)
    for (const id of fresh) toast.info(t('delivery.newForYou', { id }), { duration: 10_000 })
    if (fresh.length > 0) navigator.vibrate?.([200, 100, 200])
  }, [data, t])

  return (data ?? []).filter((order) =>
    ['ASSIGNED', 'OUT_FOR_DELIVERY'].includes(order.deliveryStatus),
  ).length
}
