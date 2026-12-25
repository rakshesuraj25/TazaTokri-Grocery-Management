import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ArrowRightLeft,
  Banknote,
  Check,
  CreditCard,
  MapPin,
  Package,
  Plus,
  ReceiptIndianRupee,
  ShoppingBasket,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { VegetableImage } from '@/components/VegetableImage'
import { useVegetableName } from '@/hooks/useVegetableName'
import type { CartComboItem, CartItem } from '@/features/cart/types'
import type { CustomerAddress } from '@/features/users/types'
import type { CustomerLoyaltySummary } from '@/features/loyalty/api'
import type { PromoPreview } from '@/features/retention/api'
import {
  DEFAULT_STORE_RULES,
  isMinimumOrderMet,
  isPincodeServiceable,
  isSameDayDeliveryIST,
  type StoreRules,
} from '@/lib/businessRules'
import { formatClock, translatePackLabel } from '@/lib/i18nFormatters'
import { mulMoney, subMoney, formatPrice } from '@/lib/money'
import { cn } from '@/lib/utils'
import type Decimal from 'decimal.js'
import type { IfUnavailable, OrderPaymentMethod } from '../types'

export type CheckoutStep = 1 | 2 | 3

/** One card of the checkout. The step the customer is on has a green line around it. */
function StepCard({
  icon,
  title,
  action,
  active = false,
  children,
}: {
  icon: ReactNode
  title: string
  action?: ReactNode
  active?: boolean
  children: ReactNode
}) {
  return (
    <Card className={cn('space-y-3 p-4', active && 'ring-primary/30 ring-2')}>
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-2">
        <h2 className="[&_svg]:text-primary flex items-center gap-2 text-base leading-tight font-bold [&_svg]:size-4.5 [&_svg]:shrink-0">
          {icon}
          {title}
        </h2>
        {action}
      </div>
      {children}
    </Card>
  )
}

const CHOICE =
  'flex w-full items-start gap-3 rounded-lg border p-3 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50'

/** A choice card: green line and a filled dot when chosen. */
function choiceClass(active: boolean) {
  return cn(
    CHOICE,
    active
      ? 'border-primary bg-primary/5 ring-primary ring-1'
      : 'border-border bg-card enabled:hover:border-primary/40 enabled:hover:bg-secondary/40',
  )
}

function ChoiceDot({ active }: { active: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        'mt-0.5 flex size-4.5 shrink-0 items-center justify-center rounded-full border',
        active ? 'border-primary bg-primary text-primary-foreground' : 'border-input',
      )}
    >
      {active && <Check className="size-3" />}
    </span>
  )
}

export function CheckoutAddressStep({
  activeStep,
  addresses,
  selectedAddressId,
  onSelectAddress,
  onAddAddress,
}: {
  activeStep: boolean
  addresses: CustomerAddress[]
  selectedAddressId: string
  onSelectAddress: (id: string) => void
  onAddAddress: () => void
}) {
  const { t } = useTranslation()
  const [showAll, setShowAll] = useState(false)
  // With an address already chosen, show only that one; "Change" opens the full list.
  const selected = addresses.find((a) => String(a.id) === selectedAddressId)
  const visible = selected && !showAll && addresses.length > 1 ? [selected] : addresses

  return (
    <StepCard
      active={activeStep}
      icon={<MapPin aria-hidden />}
      title={`1. ${t('checkout.deliveryAddress')}`}
      action={
        <Button variant="outline" size="sm" onClick={onAddAddress} className="pointer-coarse:h-11">
          <Plus aria-hidden />
          {t('checkout.addAddress')}
        </Button>
      }
    >
      {addresses.length === 0 ? (
        <p className="text-muted-foreground text-sm">{t('checkout.noAddress')}</p>
      ) : (
        <div className="space-y-2" role="radiogroup" aria-label={t('checkout.deliveryAddress')}>
          {visible.map((addr) => {
            const active = selectedAddressId === String(addr.id)
            const unserviceable = !isPincodeServiceable(addr.pincode)
            return (
              <button
                key={String(addr.id)}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => {
                  onSelectAddress(String(addr.id))
                  setShowAll(false)
                }}
                className={choiceClass(active)}
              >
                <ChoiceDot active={active} />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-bold break-words">{addr.label}</span>
                    {addr.defaultAddress && (
                      <Badge variant="secondary">{t('checkout.defaultAddressBadge')}</Badge>
                    )}
                    {unserviceable && (
                      <Badge variant="destructive">{t('addresses.invalidPincode')}</Badge>
                    )}
                  </span>
                  <span className="text-muted-foreground block text-sm break-words">
                    {addr.line1}
                    {addr.line2 ? `, ${addr.line2}` : ''} — {addr.pincode}
                  </span>
                </span>
              </button>
            )
          })}
          {visible.length < addresses.length && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setShowAll(true)}
              data-testid="checkout-change-address"
              className="text-primary pointer-coarse:h-11"
            >
              {t('checkout.changeAddress', { count: addresses.length })}
            </Button>
          )}
        </div>
      )}
    </StepCard>
  )
}

export function CheckoutPaymentStep({
  activeStep,
  paymentMethod,
  onlineDisabled,
  cashNote,
  onSelectMethod,
}: {
  activeStep: boolean
  paymentMethod: OrderPaymentMethod
  onlineDisabled: boolean
  /** Set when this order is more than a new customer may pay with cash. */
  cashNote?: string | null
  onSelectMethod: (method: OrderPaymentMethod) => void
}) {
  const { t } = useTranslation()
  const methods = [
    { value: 'COD', label: t('checkout.cod'), icon: Banknote, disabled: false },
    { value: 'ONLINE', label: t('checkout.online'), icon: CreditCard, disabled: onlineDisabled },
  ] as const

  return (
    <StepCard
      active={activeStep}
      icon={<CreditCard aria-hidden />}
      title={`2. ${t('checkout.paymentMethod')}`}
    >
      <div
        className="grid grid-cols-2 gap-2"
        role="radiogroup"
        aria-label={t('checkout.paymentMethod')}
      >
        {methods.map(({ value, label, icon: Icon, disabled }) => {
          const active = paymentMethod === value
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={disabled}
              onClick={() => onSelectMethod(value)}
              className={choiceClass(active)}
            >
              <ChoiceDot active={active} />
              <span className="min-w-0 leading-snug font-semibold break-words">{label}</span>
              <Icon
                className="text-muted-foreground ml-auto size-4.5 shrink-0 max-sm:hidden"
                aria-hidden
              />
            </button>
          )
        })}
      </div>
      {onlineDisabled && (
        <p
          role="status"
          className="text-turmeric-foreground bg-turmeric-light rounded-lg px-3 py-2 text-sm font-medium"
        >
          {t('checkout.onlineUnavailableNow')}
        </p>
      )}
      {cashNote && (
        <p
          role="alert"
          className="text-tomato bg-tomato-light rounded-lg px-3 py-2 text-sm font-medium"
        >
          {cashNote}
        </p>
      )}
    </StepCard>
  )
}

const MISSING_CHOICES: IfUnavailable[] = ['REMOVE', 'CALL', 'REPLACE']

/** What to do when a vegetable is finished or not good enough. */
export function CheckoutMissingStep({
  value,
  onChange,
}: {
  value: IfUnavailable
  onChange: (value: IfUnavailable) => void
}) {
  const { t } = useTranslation()
  return (
    <StepCard icon={<ArrowRightLeft aria-hidden />} title={t('ifUnavailable.title')}>
      <p className="text-muted-foreground text-sm">{t('ifUnavailable.intro')}</p>
      <div
        className="grid grid-cols-1 gap-2 sm:max-lg:grid-cols-3"
        role="radiogroup"
        aria-label={t('ifUnavailable.title')}
      >
        {MISSING_CHOICES.map((choice) => (
          <button
            key={choice}
            type="button"
            role="radio"
            aria-checked={value === choice}
            onClick={() => onChange(choice)}
            className={choiceClass(value === choice)}
          >
            <ChoiceDot active={value === choice} />
            <span className="min-w-0">
              <span className="block leading-snug font-semibold break-words">
                {t(`ifUnavailable.choice.${choice}`)}
              </span>
              <span className="text-muted-foreground block text-xs">
                {t(`ifUnavailable.hint.${choice}`)}
              </span>
            </span>
          </button>
        ))}
      </div>
    </StepCard>
  )
}

/** What is in the order and when it comes. */
export function CheckoutItemsCard({
  activeStep,
  items,
  combos = [],
  rules = DEFAULT_STORE_RULES,
}: {
  activeStep: boolean
  items: CartItem[]
  combos?: CartComboItem[]
  rules?: StoreRules
}) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const isSameDay = isSameDayDeliveryIST(new Date(), rules.cutoffTime)

  const lines = [
    ...combos.map((c) => ({
      key: `combo-${c.comboId}`,
      picture: (
        <span className="bg-sage text-primary flex size-10 shrink-0 items-center justify-center rounded-lg">
          <Package className="size-4.5" aria-hidden />
        </span>
      ),
      title: name(c),
      details: c.contentsSummary,
      count: c.count,
      total: mulMoney(c.sellingPrice, c.count).toFixed(2),
    })),
    ...items.map((i) => ({
      key: `${i.vegetableId}-${i.unitId}`,
      picture: <VegetableImage nameEn={i.nameEn} alt="" size="xs" className="!rounded-lg" />,
      title: name(i),
      details: translatePackLabel(i.unitLabel, t),
      count: i.count,
      total: mulMoney(i.pricePerUnit, i.count).toFixed(2),
    })),
  ]

  return (
    <StepCard
      active={activeStep}
      icon={<ShoppingBasket aria-hidden />}
      title={`3. ${t('checkout.orderSummary')}`}
      action={
        <Badge variant="secondary">
          {t('checkout.deliveryDate')}:{' '}
          {isSameDay ? t('checkout.deliveryToday') : t('checkout.deliveryTomorrow')}
        </Badge>
      }
    >
      <p className="text-muted-foreground text-sm">
        {t(isSameDay ? 'shop.cutoffBefore' : 'shop.cutoffAfter', {
          time: formatClock(rules.cutoffTime, t),
        })}
      </p>
      <ul className="divide-border/70 divide-y">
        {lines.map((line) => (
          <li key={line.key} className="flex items-center gap-3 py-2 text-sm first:pt-0 last:pb-0">
            {line.picture}
            <span className="min-w-0 flex-1">
              <span className="block leading-snug font-semibold break-words">{line.title}</span>
              <span className="text-muted-foreground line-clamp-2 text-xs">
                {line.details} × {line.count}
              </span>
            </span>
            <MoneyDisplay trimZeroPaise value={line.total} className="shrink-0 font-semibold" />
          </li>
        ))}
      </ul>
    </StepCard>
  )
}

/** Loyalty points, promo code, the sum and the order button. Stays in view on a PC. */
export function CheckoutBillCard({
  subtotal,
  deliveryFee,
  estimatedTotal,
  rules = DEFAULT_STORE_RULES,
  loyalty,
  redeemPointsInput = '',
  onRedeemPointsChange,
  maxRedeemPoints = 0,
  redeemError = null,
  loyaltyDiscount,
  estimatedPointsEarned = 0,
  promoInput = '',
  onPromoInputChange,
  appliedPromo = null,
  promoError = null,
  promoLoading = false,
  onApplyPromo,
  onRemovePromo,
  canPlace,
  isPending,
  onPlaceOrder,
}: {
  subtotal: Decimal
  deliveryFee: Decimal
  estimatedTotal: Decimal
  rules?: StoreRules
  loyalty?: CustomerLoyaltySummary
  redeemPointsInput?: string
  onRedeemPointsChange?: (val: string) => void
  maxRedeemPoints?: number
  redeemError?: string | null
  loyaltyDiscount?: Decimal
  estimatedPointsEarned?: number
  promoInput?: string
  onPromoInputChange?: (val: string) => void
  appliedPromo?: PromoPreview | null
  promoError?: string | null
  promoLoading?: boolean
  onApplyPromo?: () => void
  onRemovePromo?: () => void
  canPlace: boolean
  isPending: boolean
  onPlaceOrder: () => void
}) {
  const { t } = useTranslation()
  const minimumMet = isMinimumOrderMet(subtotal, rules)
  const smallButton = 'h-10 shrink-0 text-sm pointer-coarse:h-11'

  return (
    <StepCard icon={<ReceiptIndianRupee aria-hidden />} title={t('checkout.bill')}>
      {loyalty?.enabled && (
        <div className="border-border/70 space-y-2 border-b pb-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
            <span className="font-semibold">
              {t('checkout.points.available', { count: loyalty.balance })}
            </span>
            <span className="text-muted-foreground text-xs">
              {t('checkout.points.rate', { rate: formatPrice(loyalty.rupeesPerPoint) })}
            </span>
          </div>
          {onRedeemPointsChange && (
            <div className="flex items-center gap-2">
              <Label htmlFor="checkout-redeem-pts" className="sr-only">
                {t('checkout.points.redeem')}
              </Label>
              <Input
                id="checkout-redeem-pts"
                type="number"
                inputMode="numeric"
                min="0"
                placeholder={t('checkout.points.min', { count: loyalty.minRedeemPoints })}
                value={redeemPointsInput}
                onChange={(e) => onRedeemPointsChange(e.target.value)}
                className="h-10 min-w-0 pointer-coarse:h-11"
              />
              {maxRedeemPoints >= loyalty.minRedeemPoints && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className={smallButton}
                  onClick={() => onRedeemPointsChange(String(maxRedeemPoints))}
                >
                  {t('checkout.points.useMax', { count: maxRedeemPoints })}
                </Button>
              )}
              {redeemPointsInput && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className={smallButton}
                  onClick={() => onRedeemPointsChange('')}
                >
                  {t('common.clear')}
                </Button>
              )}
            </div>
          )}
          {redeemError && (
            <p role="alert" className="text-destructive text-sm font-medium">
              {redeemError}
            </p>
          )}
          {estimatedPointsEarned > 0 && (
            <p className="text-primary text-xs font-semibold">
              {t('checkout.points.earn', { count: estimatedPointsEarned })}
            </p>
          )}
        </div>
      )}

      {onPromoInputChange && onApplyPromo && (
        <div className="border-border/70 space-y-2 border-b pb-3">
          <Label htmlFor="checkout-promo-code">{t('checkout.promoCodeLabel')}</Label>
          <div className="flex items-center gap-2">
            <Input
              id="checkout-promo-code"
              placeholder={t('checkout.promoPlaceholder')}
              value={promoInput}
              disabled={Boolean(appliedPromo) || promoLoading}
              onChange={(e) => onPromoInputChange(e.target.value.toUpperCase())}
              className="h-10 min-w-0 uppercase placeholder:normal-case pointer-coarse:h-11"
            />
            {appliedPromo ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className={smallButton}
                onClick={onRemovePromo}
              >
                {t('checkout.promo.remove')}
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className={smallButton}
                disabled={!promoInput.trim()}
                loading={promoLoading}
                onClick={onApplyPromo}
              >
                {t('checkout.promo.apply')}
              </Button>
            )}
          </div>
          {promoError && (
            <p role="alert" className="text-destructive text-sm font-medium">
              {promoError}
            </p>
          )}
          {appliedPromo && (
            <p className="text-primary text-sm font-semibold">
              {t('checkout.promo.applied', {
                code: appliedPromo.code,
                amount: formatPrice(appliedPromo.discountAmount),
              })}
            </p>
          )}
        </div>
      )}

      {!minimumMet ? (
        <p className="text-turmeric-foreground bg-turmeric-light rounded-lg px-3 py-2 text-sm font-medium">
          {t('shop.minOrderHint', {
            amount: formatPrice(subMoney(rules.minOrder, subtotal)),
            min: formatPrice(rules.minOrder),
          })}
        </p>
      ) : (
        subtotal.lt(rules.freeDeliveryAbove) && (
          <p className="text-muted-foreground text-sm">
            {t('shop.freeDeliveryHint', {
              amount: formatPrice(subMoney(rules.freeDeliveryAbove, subtotal)),
            })}
          </p>
        )
      )}

      <div className="space-y-1.5 text-sm" aria-live="polite">
        <div className="flex justify-between gap-3">
          <span className="text-muted-foreground">{t('cart.subtotal')}</span>
          <MoneyDisplay trimZeroPaise value={subtotal.toFixed(2)} />
        </div>
        <div className="flex justify-between gap-3">
          <span className="text-muted-foreground">{t('cart.deliveryFee')}</span>
          <MoneyDisplay trimZeroPaise value={deliveryFee.toFixed(2)} />
        </div>
        {loyaltyDiscount && loyaltyDiscount.gt(0) && (
          <div className="text-primary flex justify-between gap-3">
            <span>{t('checkout.loyaltyDiscount')}</span>
            <span className="money-num">−{formatPrice(loyaltyDiscount.toNumber())}</span>
          </div>
        )}
        {appliedPromo && appliedPromo.discountAmount > 0 && (
          <div className="text-primary flex justify-between gap-3">
            <span>{t('checkout.promo.line', { code: appliedPromo.code })}</span>
            <span className="money-num">−{formatPrice(appliedPromo.discountAmount)}</span>
          </div>
        )}
        <div className="border-border/70 flex items-baseline justify-between gap-3 border-t pt-2 font-bold">
          <span>{t('cart.estimatedTotal')}</span>
          <MoneyDisplay
            trimZeroPaise
            value={estimatedTotal.toFixed(2)}
            className="font-display text-xl font-extrabold"
          />
        </div>
      </div>

      <Button
        size="lg"
        className="w-full"
        disabled={!canPlace}
        loading={isPending}
        onClick={onPlaceOrder}
      >
        {t('checkout.placeOrder')}
      </Button>
    </StepCard>
  )
}
