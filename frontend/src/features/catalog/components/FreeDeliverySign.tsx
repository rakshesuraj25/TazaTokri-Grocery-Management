import { useTranslation } from 'react-i18next'
import { Dust, Scooter } from '@/features/orders/components/DeliveryRide'
import { usePublicStoreSettings } from '@/features/settings/hooks'
import { formatPrice } from '@/lib/money'

/**
 * A golden shop sign: from which amount the delivery is free. Our scooter comes in on the left, rides along the road
 * below the words and leaves on the right. Without movement it stands at the right end.
 */
export function FreeDeliverySign() {
  const { t } = useTranslation()
  const { settings } = usePublicStoreSettings()
  const free = formatPrice(settings.freeDeliveryAbove)
  const min = formatPrice(settings.minOrder)
  const isAlways = settings.freeDeliveryAbove <= 0 || settings.deliveryFee <= 0

  return (
    <div data-testid="shop-delivery-strip" className="min-w-0">
      <div className="relative overflow-hidden rounded-xl bg-linear-to-b from-[#ffe08a] to-[#f0b63c] px-4 pt-2.5 pb-15 text-[#2a1a0e] shadow-[0_8px_20px_-8px_rgb(0_0_0/0.6)]">
        <span
          aria-hidden
          className="pointer-events-none absolute inset-1 rounded-lg border border-[#8a5a12]/45"
        />
        <p className="text-sm leading-tight font-bold">{t('shop.freeSign.title')}</p>
        <p className="font-organic money-num text-3xl leading-tight font-bold break-words">
          {isAlways ? t('shop.freeSign.always') : t('shop.freeSign.from', { amount: free })}
        </p>
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-3.5 bg-[#4a3b2a]">
          <span className="absolute inset-x-0 top-1/2 border-t-2 border-dashed border-[#ffe08a]/80" />
        </span>
        <span
          aria-hidden
          data-testid="free-delivery-ride"
          className="animate-ride pointer-events-none absolute inset-x-0 bottom-1 block h-12 [transform:translateX(calc(100%-5.5rem))]"
        >
          <span className="absolute bottom-0 left-0 block h-12 w-16.5">
            <span className="absolute inset-x-1.5 bottom-0 h-1 rounded-[50%] bg-black/35 blur-[1px]" />
            <Dust className="left-0" />
            <Dust className="left-1 [animation-delay:0.45s]" />
            <Scooter />
          </span>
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
