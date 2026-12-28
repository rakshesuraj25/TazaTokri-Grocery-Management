import { useTranslation } from 'react-i18next'
import { Scooter } from '@/features/orders/components/DeliveryRide'
import { usePublicStoreSettings } from '@/features/settings/hooks'
import { formatPrice } from '@/lib/money'

/** A golden shop sign: from which amount the delivery is free. Our scooter rides along its lower edge. */
export function FreeDeliverySign() {
  const { t } = useTranslation()
  const { settings } = usePublicStoreSettings()
  const free = formatPrice(settings.freeDeliveryAbove)
  const min = formatPrice(settings.minOrder)
  const isAlways = settings.freeDeliveryAbove <= 0 || settings.deliveryFee <= 0

  return (
    <div data-testid="shop-delivery-strip" className="min-w-0">
      <div className="relative overflow-hidden rounded-xl bg-linear-to-b from-[#ffe08a] to-[#f0b63c] px-4 pt-2.5 pb-7 text-[#2a1a0e] shadow-[0_8px_20px_-8px_rgb(0_0_0/0.6)]">
        <span
          aria-hidden
          className="pointer-events-none absolute inset-1 rounded-lg border border-[#8a5a12]/45"
        />
        <p className="text-sm leading-tight font-bold">{t('shop.freeSign.title')}</p>
        <p className="font-organic money-num pr-20 text-3xl leading-tight font-bold break-words">
          {isAlways ? t('shop.freeSign.always') : t('shop.freeSign.from', { amount: free })}
        </p>
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-3.5 bg-[#4a3b2a]">
          <span className="absolute inset-x-0 top-1/2 border-t-2 border-dashed border-[#ffe08a]/80" />
        </span>
        <span aria-hidden className="animate-drift absolute right-5 bottom-1 block h-14 w-19">
          <Scooter />
        </span>
      </div>
      <p className="text-foreground/85 mt-1.5 text-xs leading-snug">
        {isAlways
          ? t('shop.freeSign.min', { min })
          : t('shop.freeSign.below', { min, free, fee: formatPrice(settings.deliveryFee) })}
      </p>
    </div>
  )
}
