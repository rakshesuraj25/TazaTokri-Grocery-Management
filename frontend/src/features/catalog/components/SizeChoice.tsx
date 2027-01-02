import { useTranslation } from 'react-i18next'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { translatePackLabel } from '@/lib/i18nFormatters'
import { cn } from '@/lib/utils'
import type { BuyVegetable } from '../useBuyVegetable'

/** The sizes of a vegetable to choose from: small on its card, or big with the price of each. */
export function SizeChoice({
  buy,
  withPrices = false,
  className,
}: {
  buy: BuyVegetable
  withPrices?: boolean
  className?: string
}) {
  const { t } = useTranslation()
  return (
    <div
      role="radiogroup"
      aria-label={t('shop.chooseSize')}
      className={cn(withPrices ? 'grid grid-cols-3 gap-2' : 'flex flex-wrap gap-1', className)}
    >
      {buy.sizes.map((option) => {
        const active = option === buy.size
        return (
          <button
            key={option.unitId}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={buy.isMoreThanStock(option)}
            onClick={() => buy.chooseSize(option)}
            className={cn(
              'relative inline-flex items-center justify-center border font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-45',
              withPrices
                ? 'min-h-14 flex-col gap-0.5 rounded-lg px-1 text-sm'
                : 'min-h-8 rounded-full px-2.5 text-xs pointer-coarse:min-h-10',
              // Three sizes share the line of a narrow card.
              !withPrices && buy.sizes.length > 2 && 'grow px-1',
              active
                ? 'border-primary bg-accent text-accent-foreground'
                : 'border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground',
            )}
          >
            {translatePackLabel(option.label, t)}
            {withPrices && option.price != null && (
              <MoneyDisplay
                trimZeroPaise
                value={option.price}
                className="text-foreground text-base font-bold"
              />
            )}
            {/* Another size of it is in the cart already. */}
            {!active && buy.lineOf(option) && (
              <span className="bg-primary absolute -top-1 -right-1 size-2.5 rounded-full">
                <span className="sr-only">, {t('shop.inCart')}</span>
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
