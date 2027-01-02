import { useTranslation } from 'react-i18next'
import { formatPrice } from '@/lib/money'
import { cn } from '@/lib/utils'

export interface PriceTagProps {
  /** Authoritative server price; null/undefined renders "Price not set" instead of ₹0 */
  price: string | number | null | undefined
  unitLabel?: string | null
  /** The higher price of a day ago, shown crossed out. */
  before?: string | number | null
  /** The price of a whole kilo, beside the price of a smaller or bigger pack. */
  kiloPrice?: string | number | null
  estimated?: boolean
  size?: 'sm' | 'md' | 'lg'
  /** On a pointed gold tag, as on a market stall. */
  isOnStall?: boolean
  className?: string
}

const SIZE_STYLES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'text-sm',
  md: 'text-base',
  lg: 'text-xl',
}

export function PriceTag({
  price,
  unitLabel,
  before,
  kiloPrice,
  estimated = false,
  size = 'md',
  isOnStall = false,
  className,
}: PriceTagProps) {
  const { t } = useTranslation()

  const hasPrice =
    price !== null &&
    price !== undefined &&
    price !== '' &&
    !Number.isNaN(Number(price))

  if (!hasPrice) {
    return (
      <span
        data-testid="price-tag-missing"
        className={cn(
          'bg-turmeric-light text-turmeric-foreground inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold',
          className
        )}
      >
        {t('pricing.priceNotSet')}
      </span>
    )
  }

  return (
    <span
      data-testid="price-tag"
      className={cn('inline-flex flex-wrap items-baseline gap-1', className)}
    >
      <span
        className={cn(
          'money-num font-extrabold',
          isOnStall ? 'price-tag' : 'text-foreground',
          SIZE_STYLES[size],
        )}
      >
        {formatPrice(price)}
      </span>
      {unitLabel && (
        <span className="text-muted-foreground text-xs font-medium">/ {unitLabel}</span>
      )}
      {before != null && (
        <s className="money-num text-muted-foreground text-xs font-medium">
          <span className="sr-only">{t('shop.priceBefore')} </span>
          {formatPrice(before)}
        </s>
      )}
      {kiloPrice != null && (
        <span className="money-num text-muted-foreground text-xs font-medium whitespace-nowrap">
          ({t('shop.perKilo', { price: formatPrice(kiloPrice) })})
        </span>
      )}
      {estimated && (
        <span className="text-muted-foreground text-xs font-normal">
          ({t('common.estimated')})
        </span>
      )}
    </span>
  )
}
