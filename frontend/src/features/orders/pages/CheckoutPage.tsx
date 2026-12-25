import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ShoppingBasket } from 'lucide-react'
import { EmptyState } from '@/components/EmptyState'
import { PageShell } from '@/components/layout/PageShell'
import { PageHeader } from '@/components/PageHeader'
import { useCartStore } from '@/features/cart/store'
import { useCustomerAddresses } from '@/features/users/hooks'
import { AddAddressDialog } from '@/features/users/components/AddAddressDialog'
import { estimateDeliveryFee, isMinimumOrderMet, isPincodeServiceable } from '@/lib/businessRules'
import { usePublicStoreSettings } from '@/features/settings/hooks'
import { useMyLoyalty } from '@/features/loyalty/api'
import { retentionApi, type PromoPreview } from '@/features/retention/api'
import { useAuthStore } from '@/features/auth/store'
import { addMoney, dec, formatPrice, mulMoney, sumMoney } from '@/lib/money'
import { toApiError } from '@/lib/api'
import { useCashLimit, usePlaceOrder } from '../hooks'
import { DEFAULT_IF_UNAVAILABLE, type OrderPaymentMethod } from '../types'
import {
  CheckoutAddressStep,
  CheckoutBillCard,
  CheckoutItemsCard,
  CheckoutMissingStep,
  CheckoutPaymentStep,
  type CheckoutStep,
} from '../components/CheckoutSteps'

export default function CheckoutPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()

  const items = useCartStore((s) => s.items)
  const combos = useCartStore((s) => s.combos)
  const clientRef = useCartStore((s) => s.clientRef)
  const ifUnavailable = useCartStore((s) => s.ifUnavailable)
  const setIfUnavailable = useCartStore((s) => s.setIfUnavailable)
  const clearCart = useCartStore((s) => s.clearCart)

  const addresses = useCustomerAddresses()
  const { settings } = usePublicStoreSettings()
  const user = useAuthStore((s) => s.user)
  const loyaltyQuery = useMyLoyalty(Boolean(user))
  const placeOrder = usePlaceOrder()
  const cashLimit = useCashLimit()

  const [step, setStep] = useState<CheckoutStep>(1)
  const [selectedAddressId, setSelectedAddressId] = useState<string>('')
  const [paymentMethod, setPaymentMethod] = useState<OrderPaymentMethod>('COD')
  const [onlineDisabled, setOnlineDisabled] = useState(false)
  const [addAddrOpen, setAddAddrOpen] = useState(false)
  const [redeemPointsInput, setRedeemPointsInput] = useState<string>('')
  const [promoInput, setPromoInput] = useState<string>('')
  const [appliedPromo, setAppliedPromo] = useState<PromoPreview | null>(null)
  const [promoError, setPromoError] = useState<string | null>(null)
  const [promoLoading, setPromoLoading] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const submittingRef = useRef(false)

  useEffect(() => {
    if (!selectedAddressId && (addresses.data ?? []).length > 0) {
      const def = addresses.data!.find((a) => a.defaultAddress) ?? addresses.data![0]
      if (def) setSelectedAddressId(String(def.id))
    }
  }, [addresses.data, selectedAddressId])

  const itemsSubtotal = sumMoney(items.map((i) => mulMoney(i.pricePerUnit, i.count)))
  const combosSubtotal = sumMoney(combos.map((c) => mulMoney(c.sellingPrice, c.count)))
  const subtotal = addMoney(itemsSubtotal, combosSubtotal)
  const deliveryFee = estimateDeliveryFee(subtotal, settings)

  const loyalty = loyaltyQuery.data
  const parsedRedeem = redeemPointsInput.trim() === '' ? 0 : Math.floor(Number(redeemPointsInput))
  const redeemPoints =
    loyalty?.enabled && Number.isFinite(parsedRedeem) && parsedRedeem > 0 ? parsedRedeem : 0
  const maxAllowedRedeem = loyalty?.enabled
    ? Math.min(
        loyalty.balance,
        loyalty.maxRedeemPointsPerOrder,
        Math.floor(subtotal.div(loyalty.rupeesPerPoint || 1).toNumber()),
      )
    : 0
  const redeemError =
    redeemPoints > 0 && loyalty?.enabled
      ? redeemPoints < loyalty.minRedeemPoints
        ? t('checkout.points.errorMin', { count: loyalty.minRedeemPoints })
        : redeemPoints > loyalty.balance
          ? t('checkout.points.errorBalance', { count: loyalty.balance })
          : redeemPoints > loyalty.maxRedeemPointsPerOrder
            ? t('checkout.points.errorMax', { count: loyalty.maxRedeemPointsPerOrder })
            : redeemPoints > maxAllowedRedeem
              ? t('checkout.points.errorSubtotal')
              : null
      : null
  const loyaltyDiscount =
    loyalty?.enabled && redeemPoints > 0 && !redeemError
      ? dec(redeemPoints).mul(loyalty.rupeesPerPoint)
      : dec(0)
  const promoDiscount = appliedPromo ? dec(appliedPromo.discountAmount) : dec(0)
  const estimatedTotal = addMoney(
    subtotal.sub(loyaltyDiscount).sub(promoDiscount).lt(0)
      ? dec(0)
      : subtotal.sub(loyaltyDiscount).sub(promoDiscount),
    deliveryFee,
  )
  const estimatedPointsEarned = loyalty?.enabled
    ? Math.floor(
        Math.max(0, subtotal.sub(loyaltyDiscount).sub(promoDiscount).toNumber()) *
          (loyalty.pointsPer100Inr / 100),
      )
    : 0

  const handleApplyPromo = async () => {
    const code = promoInput.trim().toUpperCase()
    if (!code) return
    setPromoLoading(true)
    setPromoError(null)
    try {
      const preview = await retentionApi.validatePromo(
        code,
        subtotal.toNumber(),
        loyaltyDiscount.toNumber(),
      )
      setAppliedPromo(preview)
    } catch (err) {
      setAppliedPromo(null)
      setPromoError(toApiError(err).message)
    } finally {
      setPromoLoading(false)
    }
  }

  const handleRemovePromo = () => {
    setAppliedPromo(null)
    setPromoInput('')
    setPromoError(null)
  }
  const selectedAddress = (addresses.data ?? []).find((a) => String(a.id) === selectedAddressId)
  const selectedPinServiceable = !selectedAddress || isPincodeServiceable(selectedAddress.pincode)

  if (items.length === 0 && combos.length === 0) {
    return (
      <PageShell>
        <EmptyState
          icon={<ShoppingBasket className="size-8" aria-hidden />}
          headingLevel="h1"
          title={t('shop.cartEmpty')}
          description={t('shop.cartEmptyHint')}
          actionLabel={t('nav.shop')}
          actionTo="/shop"
        />
      </PageShell>
    )
  }

  const cashLeft = cashLimit.data?.left
  const cashNote =
    paymentMethod === 'COD' && cashLeft != null && dec(estimatedTotal).gt(dec(cashLeft))
      ? t('checkout.cashLimit', { amount: formatPrice(cashLeft) })
      : null

  const handlePlaceOrder = () => {
    if (!selectedAddressId || placeOrder.isPending || submittingRef.current) return
    submittingRef.current = true
    setServerError(null)

    placeOrder.mutate(
      {
        clientRef,
        addressId: selectedAddressId,
        paymentMethod,
        items: items.map((i) => ({
          vegetableId: i.vegetableId,
          unitId: i.unitId,
          count: i.count,
        })),
        ...(combos.length > 0
          ? {
              combos: combos.map((c) => ({
                comboId: Number(c.comboId),
                count: c.count,
              })),
            }
          : {}),
        ...(redeemPoints > 0 && !redeemError ? { redeemPoints } : {}),
        ...(appliedPromo ? { promoCode: appliedPromo.code } : {}),
        ifUnavailable: ifUnavailable ?? DEFAULT_IF_UNAVAILABLE,
      },
      {
        onSuccess: (order) => {
          submittingRef.current = false
          clearCart()
          navigate(`/shop/orders/${order.id}`, { replace: true, state: { justPlaced: true } })
        },
        onError: (err) => {
          submittingRef.current = false
          const apiErr = toApiError(err)
          if (
            apiErr.status === 400 &&
            apiErr.message.toLowerCase().includes('online payment is not available')
          ) {
            setOnlineDisabled(true)
            setPaymentMethod('COD')
            setServerError(t('checkout.onlineUnavailableNow'))
            return
          }
          setServerError(apiErr.message)
        },
      },
    )
  }

  const warning = 'rounded-xl border p-3.5 text-sm font-medium'

  return (
    <PageShell>
      <PageHeader serif backTo="/shop" title={t('checkout.title')} />

      {!settings.storeOpen && (
        <p
          role="alert"
          className={`bg-turmeric-light text-turmeric-foreground border-turmeric/40 ${warning}`}
        >
          {t('shop.storePausedBanner')}
        </p>
      )}

      {selectedAddress && !selectedPinServiceable && (
        <p role="alert" className={`bg-tomato-light text-tomato border-tomato/30 ${warning}`}>
          {t('addresses.invalidPincode')}
        </p>
      )}

      {serverError && (
        <p
          role="alert"
          aria-live="assertive"
          className={`bg-tomato-light text-tomato border-tomato/30 ${warning}`}
        >
          {serverError}
        </p>
      )}

      {/* Phone: one under the other. Tablet and up: the bill beside the steps. Big screens: three columns. */}
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_23rem] xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_25rem]">
        <div className="space-y-4">
          <CheckoutAddressStep
            activeStep={step === 1}
            addresses={addresses.data ?? []}
            selectedAddressId={selectedAddressId}
            onSelectAddress={(id) => {
              setSelectedAddressId(id)
              setStep(2)
            }}
            onAddAddress={() => setAddAddrOpen(true)}
          />

          <CheckoutPaymentStep
            activeStep={step === 2}
            paymentMethod={paymentMethod}
            onlineDisabled={onlineDisabled || settings?.onlinePaymentAvailable !== true}
            cashNote={cashNote}
            onSelectMethod={(method) => {
              setPaymentMethod(method)
              setStep(3)
            }}
          />

          <CheckoutMissingStep value={ifUnavailable} onChange={setIfUnavailable} />
        </div>

        <CheckoutItemsCard activeStep={step === 3} items={items} combos={combos} rules={settings} />

        <div className="lg:sticky lg:top-18 lg:col-start-2 lg:row-span-2 lg:row-start-1 xl:col-start-3 xl:row-span-1">
          <CheckoutBillCard
            subtotal={subtotal}
            deliveryFee={deliveryFee}
            estimatedTotal={estimatedTotal}
            rules={settings}
            loyalty={loyalty}
            redeemPointsInput={redeemPointsInput}
            onRedeemPointsChange={setRedeemPointsInput}
            maxRedeemPoints={maxAllowedRedeem}
            redeemError={redeemError}
            loyaltyDiscount={loyaltyDiscount}
            estimatedPointsEarned={estimatedPointsEarned}
            promoInput={promoInput}
            onPromoInputChange={setPromoInput}
            appliedPromo={appliedPromo}
            promoError={promoError}
            promoLoading={promoLoading}
            onApplyPromo={() => void handleApplyPromo()}
            onRemovePromo={handleRemovePromo}
            canPlace={
              Boolean(selectedAddressId) &&
              settings.storeOpen &&
              selectedPinServiceable &&
              !redeemError &&
              !cashNote &&
              isMinimumOrderMet(subtotal, settings)
            }
            isPending={placeOrder.isPending}
            onPlaceOrder={handlePlaceOrder}
          />
        </div>
      </div>

      <AddAddressDialog
        open={addAddrOpen}
        onClose={() => setAddAddrOpen(false)}
        onCreated={(addr) => {
          setSelectedAddressId(String(addr.id))
          setStep(2)
        }}
      />
    </PageShell>
  )
}
