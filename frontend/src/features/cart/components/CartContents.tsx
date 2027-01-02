import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import {
  AlertCircle,
  BookmarkPlus,
  ClipboardList,
  Package,
  ShoppingBasket,
  Trash2,
  Truck,
  Undo2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { WovenProgress } from '@/components/brand/WovenProgress'
import { EmptyState } from '@/components/EmptyState'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { Stepper } from '@/components/Stepper'
import { VegetableImage } from '@/components/VegetableImage'
import { useVegetableName } from '@/hooks/useVegetableName'
import { useCartStore } from '@/features/cart/store'
import { IfUnavailableChoice } from '@/features/orders/components/IfUnavailableChoice'
import { nextGoal } from '../nextGoal'
import { CartIdeas } from './CartIdeas'
import { CartTokri } from './CartTokri'
import {
  MAX_ITEM_COUNT,
  estimateDeliveryFee,
  isMinimumOrderMet,
  type StoreRules,
} from '@/lib/businessRules'
import { deliveryDayText } from '@/features/settings/deliveryDay'
import { usePublicStoreSettings } from '@/features/settings/hooks'
import { translatePackLabel } from '@/lib/i18nFormatters'
import { addMoney, dec, mulMoney, sumMoney } from '@/lib/money'

export interface CartContentsProps {
  onCheckout: () => void
  onSaveAsBasket?: () => void
  /** Opens "paste your shopping list"; offered in an empty cart. */
  onOpenList?: () => void
  /** Below an empty cart, so that it is never a dead end: the dishes of the day. */
  whenEmpty?: ReactNode
  prunedNames?: string[]
  onDismissPruned?: () => void
  rules?: StoreRules
}

/** The cart: the lines scroll, the bill and the checkout button stay in view below them. */
export function CartContents({
  onCheckout,
  onSaveAsBasket,
  onOpenList,
  whenEmpty,
  prunedNames = [],
  onDismissPruned,
  rules: rulesProp,
}: CartContentsProps) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const { settings } = usePublicStoreSettings()
  const rules = rulesProp ?? settings
  const items = useCartStore((s) => s.items)
  const combos = useCartStore((s) => s.combos)
  const updateCount = useCartStore((s) => s.updateCount)
  const addItem = useCartStore((s) => s.addItem)
  const removeItem = useCartStore((s) => s.removeItem)
  const updateComboCount = useCartStore((s) => s.updateComboCount)
  const addCombo = useCartStore((s) => s.addCombo)
  const removeCombo = useCartStore((s) => s.removeCombo)
  const ifUnavailable = useCartStore((s) => s.ifUnavailable)
  const setIfUnavailable = useCartStore((s) => s.setIfUnavailable)

  const itemsSubtotal = sumMoney(items.map((i) => mulMoney(i.pricePerUnit, i.count)))
  const combosSubtotal = sumMoney(combos.map((c) => mulMoney(c.sellingPrice, c.count)))
  const subtotal = addMoney(itemsSubtotal, combosSubtotal)
  const deliveryFee = estimateDeliveryFee(subtotal, rules)
  const estimatedTotal = addMoney(subtotal, deliveryFee)
  const isEmpty = items.length === 0 && combos.length === 0

  const goal = nextGoal(subtotal, rules, t)

  /** What was just taken out: on a phone the bin is quickly touched by mistake. */
  const [removed, setRemoved] = useState<{ title: string; putBack: () => void } | null>(null)
  const remove = (title: string, take: () => void, putBack: () => void) => {
    take()
    setRemoved({ title, putBack })
  }

  return (
    <div className="flex min-h-0 flex-auto flex-col">
      <div className="min-h-0 flex-auto space-y-4 overflow-y-auto overscroll-contain px-4 pb-4">
        {removed && (
          <div
            role="status"
            className="bg-muted flex items-center justify-between gap-2 rounded-xl py-1 pr-1 pl-3.5 text-sm font-medium"
          >
            {t('cart.removed', { name: removed.title })}
            <Button
              type="button"
              variant="ghost"
              className="text-primary shrink-0"
              onClick={() => {
                removed.putBack()
                setRemoved(null)
              }}
            >
              <Undo2 aria-hidden />
              {t('common.undo')}
            </Button>
          </div>
        )}
        {prunedNames.length > 0 && (
          <div
            role="status"
            aria-live="polite"
            className="bg-turmeric-light text-turmeric-foreground flex items-start justify-between gap-2 rounded-lg p-3 text-sm font-medium"
          >
            <span className="flex items-start gap-1.5">
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>{t('cart.prunedNotice', { items: prunedNames.join(', ') })}</span>
            </span>
            {onDismissPruned && (
              <button type="button" onClick={onDismissPruned} className="shrink-0 underline">
                {t('common.close')}
              </button>
            )}
          </div>
        )}

        {isEmpty ? (
          <>
            <EmptyState
              icon={<ShoppingBasket className="size-8" aria-hidden />}
              photo="empty-cart"
              title={t('shop.cartEmpty')}
              description={t('shop.cartEmptyHint')}
              action={
                onOpenList && (
                  <Button type="button" variant="outline" onClick={onOpenList}>
                    <ClipboardList aria-hidden />
                    {t('shopList.open')}
                  </Button>
                )
              }
            />
            <CartIdeas isEmpty />
            {whenEmpty}
          </>
        ) : (
          <>
            {items.length > 0 && <CartTokri places={5} className="tall:w-52 mx-auto w-44" />}
            <div className="bg-accent text-accent-foreground space-y-2 rounded-xl p-3.5 text-sm">
              <WovenProgress
                value={goal ? goal.percent : 100}
                label={goal ? goal.text : t('shop.freeDeliveryMet')}
              />
              <p className="font-semibold">{goal ? goal.text : t('shop.freeDeliveryMet')}</p>
              {/* When it comes, before the customer goes to checkout. */}
              {rules.storeOpen && (
                <p className="flex items-start gap-2" data-testid="cart-delivery-day">
                  <Truck className="text-primary mt-0.5 size-4 shrink-0" aria-hidden />
                  {deliveryDayText(rules, t)}
                </p>
              )}
            </div>

            <ul className="divide-input divide-y divide-dashed">
              {combos.map((combo) => {
                const cap =
                  combo.maxAvailableCombos && combo.maxAvailableCombos > 0
                    ? Math.min(combo.maxAvailableCombos, 10)
                    : 10
                return (
                  <CartLine
                    key={`combo-${combo.comboId}`}
                    picture={
                      <span className="bg-sage text-primary flex size-14 shrink-0 items-center justify-center rounded-lg">
                        <Package className="size-5" aria-hidden />
                      </span>
                    }
                    title={name(combo)}
                    details={
                      <>
                        {combo.contentsSummary} ·{' '}
                        <MoneyDisplay trimZeroPaise value={combo.sellingPrice} />
                      </>
                    }
                    total={mulMoney(combo.sellingPrice, combo.count).toFixed(2)}
                    count={combo.count}
                    canIncrease={combo.count < cap}
                    onCount={(count) => updateComboCount(combo.comboId, count)}
                    onRemove={() =>
                      remove(
                        name(combo),
                        () => removeCombo(combo.comboId),
                        () => addCombo(combo),
                      )
                    }
                  />
                )
              })}

              {items.map((item) => {
                const totalVegBaseInCart = items
                  .filter((i) => i.vegetableId === item.vegetableId)
                  .reduce((acc, i) => acc.add(dec(i.quantityInBaseUnit).mul(i.count)), dec(0))
                const hasMaxStock =
                  item.availableStock !== undefined &&
                  item.availableStock !== null &&
                  item.availableStock !== '' &&
                  totalVegBaseInCart.add(dec(item.quantityInBaseUnit)).gt(dec(item.availableStock))
                return (
                  <CartLine
                    key={`${item.vegetableId}-${item.unitId}`}
                    picture={
                      <VegetableImage
                        nameEn={item.nameEn}
                        alt=""
                        size="xs"
                        className="!size-14 !rounded-lg"
                      />
                    }
                    title={name(item)}
                    details={
                      <>
                        {translatePackLabel(item.unitLabel, t)} ·{' '}
                        <MoneyDisplay trimZeroPaise value={item.pricePerUnit} />
                      </>
                    }
                    total={mulMoney(item.pricePerUnit, item.count).toFixed(2)}
                    count={item.count}
                    canIncrease={item.count < MAX_ITEM_COUNT && !hasMaxStock}
                    onCount={(count) => updateCount(item.vegetableId, item.unitId, count)}
                    onRemove={() =>
                      remove(
                        name(item),
                        () => removeItem(item.vegetableId, item.unitId),
                        () => addItem(item),
                      )
                    }
                  />
                )
              })}
            </ul>

            {/* Before the suggestions: they load later and would push these choices away from the finger. */}
            <div className="space-y-2">
              <h3 className="text-sm font-semibold">{t('ifUnavailable.title')}</h3>
              <IfUnavailableChoice value={ifUnavailable} onChange={setIfUnavailable} />
            </div>

            <CartIdeas isEmpty={false} />
          </>
        )}
      </div>

      {!isEmpty && (
        <div className="border-input space-y-3 border-t border-dashed px-4 pt-3 pb-4">
          <div className="space-y-1 text-sm" aria-live="polite">
            <div className="flex justify-between gap-3">
              <span className="text-muted-foreground">{t('cart.subtotal')}</span>
              <MoneyDisplay trimZeroPaise value={subtotal.toFixed(2)} />
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-muted-foreground">{t('cart.deliveryFee')}</span>
              <MoneyDisplay trimZeroPaise value={deliveryFee.toFixed(2)} />
            </div>
            <div className="flex items-baseline justify-between gap-3 font-bold">
              <span>{t('cart.estimatedTotal')}</span>
              <MoneyDisplay
                trimZeroPaise
                value={estimatedTotal.toFixed(2)}
                className="font-display text-2xl leading-none font-extrabold"
              />
            </div>
          </div>

          {!rules.storeOpen && (
            <p
              role="status"
              className="bg-turmeric-light text-turmeric-foreground rounded-lg px-3 py-2 text-sm font-medium"
            >
              {t('shop.storePausedNotice')}
            </p>
          )}
          <Button
            size="lg"
            variant="rani"
            className="w-full"
            disabled={!rules.storeOpen || !isMinimumOrderMet(subtotal, rules)}
            onClick={onCheckout}
          >
            {t('cart.proceedToCheckout')}
          </Button>

          {onSaveAsBasket && items.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-primary w-full pointer-coarse:h-11"
              onClick={onSaveAsBasket}
            >
              <BookmarkPlus aria-hidden />
              {t('baskets.saveCurrentBasket')}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}

function CartLine({
  picture,
  title,
  details,
  total,
  count,
  canIncrease,
  onCount,
  onRemove,
}: {
  picture: ReactNode
  title: string
  /** Pack size and the price of one. */
  details: ReactNode
  total: string
  count: number
  canIncrease: boolean
  onCount: (count: number) => void
  onRemove: () => void
}) {
  const { t } = useTranslation()
  return (
    <li className="flex gap-3 py-3 first:pt-0 last:pb-0">
      {picture}
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex items-start justify-between gap-3 text-sm">
          <p className="line-clamp-2 min-w-0 leading-snug font-semibold break-words">{title}</p>
          <MoneyDisplay trimZeroPaise value={total} className="shrink-0 font-bold" />
        </div>
        <div className="flex items-center justify-between gap-2">
          <p className="text-muted-foreground line-clamp-2 min-w-0 text-xs">{details}</p>
          <div className="flex shrink-0 items-center gap-1">
            <Stepper count={count} canIncrease={canIncrease} onChange={onCount} />
            <button
              type="button"
              onClick={onRemove}
              aria-label={t('common.delete')}
              title={t('common.delete')}
              className="text-muted-foreground hover:text-destructive hover:bg-secondary inline-flex size-9 items-center justify-center rounded-full transition-colors pointer-coarse:size-11"
            >
              <Trash2 className="size-4" aria-hidden />
            </button>
          </div>
        </div>
      </div>
    </li>
  )
}
