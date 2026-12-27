import { useTranslation } from 'react-i18next'
import { ShoppingBasket } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/StatusBadge'
import { Stepper } from '@/components/Stepper'
import { cn } from '@/lib/utils'
import type { BuyVegetable } from '../useBuyVegetable'

/** Add button, or the count with minus and plus once it is in the cart: the same height, so nothing jumps. */
export function BuyButton({
  buy,
  onAdded,
  className,
}: {
  buy: BuyVegetable
  onAdded?: () => void
  className?: string
}) {
  const { t } = useTranslation()
  if (!buy.canBuy) return <StatusBadge kind="stock" status="OUT_OF_STOCK" className="self-start" />
  if (buy.inCart) {
    return (
      <Stepper
        count={buy.inCart.count}
        canIncrease={buy.canAdd}
        onChange={buy.setCount}
        className={className}
      />
    )
  }
  return (
    <Button
      size="sm"
      disabled={!buy.canAdd}
      onClick={() => {
        buy.add()
        onAdded?.()
      }}
      className={cn('shrink-0 rounded-lg px-3.5 text-sm pointer-coarse:h-11', className)}
    >
      <ShoppingBasket aria-hidden />
      {t('shop.addToCart')}
    </Button>
  )
}
