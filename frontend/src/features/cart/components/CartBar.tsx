import { useTranslation } from 'react-i18next'
import { ShoppingBag } from 'lucide-react'
import { EstimatedAmount } from '@/components/MoneyDisplay'
import { usePublicStoreSettings } from '@/features/settings/hooks'
import { estimateDeliveryFee } from '@/lib/businessRules'
import { dockBottom } from '@/lib/dock'
import { addMoney, mulMoney, sumMoney } from '@/lib/money'
import { nextGoal } from '../nextGoal'
import { useCartStore } from '../store'

/**
 * The cart while shopping: how many, how much, and what is missing for free delivery. Above the menu on a phone, in
 * the corner on a PC.
 */
export function CartBar({
  onOpen,
  hasNews = false,
}: {
  onOpen: () => void
  /** Something was taken out of the cart: the bar stays, even when the cart is empty now. */
  hasNews?: boolean
}) {
  const { t } = useTranslation()
  const { settings } = usePublicStoreSettings()
  const items = useCartStore((s) => s.items)
  const combos = useCartStore((s) => s.combos)

  const count = [...items, ...combos].reduce((sum, line) => sum + line.count, 0)
  if (count === 0 && !hasNews) return null

  const subtotal = addMoney(
    sumMoney(items.map((i) => mulMoney(i.pricePerUnit, i.count))),
    sumMoney(combos.map((c) => mulMoney(c.sellingPrice, c.count))),
  )
  const total = addMoney(subtotal, estimateDeliveryFee(subtotal, settings))
  const goal = nextGoal(subtotal, settings, t)

  return (
    <div
      ref={dockBottom}
      data-cart-bar
      className="fixed inset-x-0 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-xl px-3 pb-2 lg:right-5 lg:bottom-5 lg:left-auto lg:w-96 lg:p-0 2xl:right-6"
    >
      <button
        type="button"
        onClick={onOpen}
        className="dark on-green bg-background hover:bg-secondary ring-border relative flex min-h-14 w-full items-center gap-3 overflow-hidden rounded-2xl px-4 py-2.5 text-left shadow-[var(--shadow-floating)] ring-1 transition-colors"
      >
        <span className="bg-primary text-primary-foreground flex size-10 shrink-0 items-center justify-center rounded-full">
          <ShoppingBag className="size-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold">
            {t('shop.viewCart')} ({count})
          </span>
          {subtotal.gt(0) && (
            <span className="block text-xs leading-snug opacity-90">
              {goal ? goal.text : t('shop.freeDeliveryMet')}
            </span>
          )}
        </span>
        <EstimatedAmount
          trimZeroPaise
          value={subtotal.gt(0) ? total.toFixed(2) : '0.00'}
          className="font-display text-primary shrink-0 text-xl font-extrabold [&>span:last-child]:text-current [&>span:last-child]:opacity-90"
        />
        {/* How far it is to the smallest order, and then to free delivery. */}
        {subtotal.gt(0) && (
          <span aria-hidden className="absolute inset-x-0 bottom-0 h-1 bg-black/20">
            <span
              data-testid="cart-bar-progress"
              className="bg-turmeric block h-full transition-[width] duration-500"
              style={{ width: `${goal ? goal.percent : 100}%` }}
            />
          </span>
        )}
      </button>
    </div>
  )
}
