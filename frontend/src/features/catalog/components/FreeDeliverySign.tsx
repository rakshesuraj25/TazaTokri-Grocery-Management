import { useTranslation } from 'react-i18next'
import { Dust, Scooter } from '@/features/orders/components/DeliveryRide'
import { usePublicStoreSettings } from '@/features/settings/hooks'
import { formatPrice } from '@/lib/money'

/**
 * A shop sign in the colour of cane: from which amount the delivery is free. Our scooter comes in on the left, rides along the road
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
      <div className="bg-cane text-tag-ink relative overflow-hidden rounded-lg px-3.5 pt-1.5 pb-9 sm:pb-12 lg:pb-14">
        <p className="flex flex-wrap items-baseline gap-x-2 leading-tight font-bold">
          <span className="text-sm">{t('shop.freeSign.title')}</span>
          <span className="money-num text-xl font-extrabold break-words lg:text-3xl">
            {isAlways ? t('shop.freeSign.always') : t('shop.freeSign.from', { amount: free })}
          </span>
        </p>
        <span aria-hidden className="bg-tag-ink absolute inset-x-0 bottom-0 h-3">
          <span className="border-cane absolute inset-x-0 top-1/2 border-t-2 border-dashed" />
        </span>
        <span
          aria-hidden
          data-testid="free-delivery-ride"
          className="animate-ride pointer-events-none absolute inset-x-0 bottom-1 block h-12 [transform:translateX(calc(100%-5.5rem))]"
        >
          <span className="absolute bottom-0 left-0 block h-12 w-16.5 origin-bottom-left max-sm:scale-75">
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
