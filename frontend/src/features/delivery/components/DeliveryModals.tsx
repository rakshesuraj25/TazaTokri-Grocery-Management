import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Banknote,
  CheckCircle2,
  KeyRound,
  Phone,
  QrCode,
  ShieldCheck,
  UserCheck,
} from 'lucide-react'
import { toast } from 'sonner'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Field } from '@/components/Field'
import { FormMessage } from '@/components/FormMessage'
import { dec, formatMoney, toApiMoney } from '@/lib/money'
import { toApiError } from '@/lib/api'
import { useShopContact } from '@/features/shop-contact/hooks'
import { useMarkDelivered, useMarkFailed, useVerifyDeliveryOtp } from '../hooks'
import type { DeliveryOrder } from '../types'
import { TakeBagPhoto } from './BagPhoto'

interface DeliverOrderDialogProps {
  order: DeliveryOrder | null
  onClose: () => void
}

/** `value` is what gets saved with the order; the rider sees the translated label. */
const RECIPIENT_PRESETS = [
  { value: 'Customer', label: 'delivery.recipient.customer' },
  { value: 'Family member', label: 'delivery.recipient.family' },
  { value: 'Neighbor / Security', label: 'delivery.recipient.neighbour' },
] as const

const SHEET = 'mx-auto max-h-[90dvh] max-w-lg gap-3 overflow-hidden p-0 pt-4'
const SHEET_BODY = 'min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pt-0.5 pb-1'
/** The buttons stay in view while the form above them scrolls. */
const SHEET_FOOT =
  'border-border space-y-3 border-t px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]'
const CHIP = 'h-auto min-h-9 rounded-full py-1.5 whitespace-normal pointer-coarse:min-h-11'

export function DeliverOrderDialog({ order, onClose }: DeliverOrderDialogProps) {
  const { t } = useTranslation()
  const markDelivered = useMarkDelivered()
  const shopPhone = useShopContact().data?.phone
  const verifyOtp = useVerifyDeliveryOtp()

  const [recipientName, setRecipientName] = useState('Customer')
  const [deliveryNote, setDeliveryNote] = useState('')
  const [collectMethod, setCollectMethod] = useState<'CASH' | 'UPI_QR'>('CASH')
  const [upiRef, setUpiRef] = useState('')
  const [dialogError, setDialogError] = useState<string | null>(null)

  const [otpVerifiedLocal, setOtpVerifiedLocal] = useState(false)
  const [otpInput, setOtpInput] = useState('')

  useEffect(() => {
    setRecipientName('Customer')
    setDeliveryNote('')
    setCollectMethod('CASH')
    setUpiRef('')
    setDialogError(null)
    setOtpVerifiedLocal(Boolean(order?.otpVerified))
    setOtpInput('')
  }, [order])

  const isVerified = Boolean(order?.otpVerified) || otpVerifiedLocal

  const handleVerifyOtp = (typed: string) => {
    if (!order || verifyOtp.isPending) return
    const cleaned = typed.trim()
    if (!/^[0-9]{6}$/.test(cleaned)) {
      setDialogError(t('delivery.otpSixDigitsRequired'))
      return
    }
    setDialogError(null)
    verifyOtp.mutate(
      { orderId: order.orderId, otp: cleaned },
      {
        onSuccess: () => {
          setOtpVerifiedLocal(true)
          toast.success(t('delivery.codeRight'))
        },
        onError: (err) => setDialogError(toApiError(err).message),
      },
    )
  }

  const handleConfirm = () => {
    if (!order) return
    setDialogError(null)

    // The server decides whether the code or a shop approval is in place; an approval
    // given while this dialog is open must not be blocked by stale data here.
    const cleanRecipient = recipientName.trim()

    const needsCollection = dec(order.amountToCollect).gt(0)
    if (needsCollection && collectMethod === 'UPI_QR' && upiRef.trim().length < 4) {
      setDialogError(t('delivery.upiReferenceRequired'))
      return
    }

    markDelivered.mutate(
      {
        orderId: order.orderId,
        body: {
          ...(needsCollection
            ? {
                method: collectMethod,
                amountCollected: toApiMoney(order.amountToCollect),
                reference: collectMethod === 'UPI_QR' ? upiRef.trim() : undefined,
              }
            : {}),
          recipientName: cleanRecipient || 'Customer',
          deliveryNote: deliveryNote.trim() || undefined,
        },
      },
      {
        onSuccess: () => {
          toast.success(t('delivery.deliveredSuccess'))
          onClose()
        },
        onError: (err) => setDialogError(toApiError(err).message),
      },
    )
  }

  const isPreset = RECIPIENT_PRESETS.some((preset) => preset.value === recipientName)

  return (
    <Sheet open={Boolean(order)} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="bottom" className={SHEET}>
        {order && (
          <>
            <SheetHeader className="px-4">
              <SheetTitle>{t('delivery.markDeliveredTitle', { id: order.orderId })}</SheetTitle>
            </SheetHeader>

            <div className={SHEET_BODY}>
              <div className="space-y-2">
                <p className="flex items-center gap-2 text-sm font-bold">
                  <UserCheck className="text-primary size-4" aria-hidden />
                  {t('delivery.whoReceived')}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {RECIPIENT_PRESETS.map((preset) => (
                    <Button
                      key={preset.value}
                      type="button"
                      size="sm"
                      variant={recipientName === preset.value ? 'default' : 'outline'}
                      aria-pressed={recipientName === preset.value}
                      className={CHIP}
                      onClick={() => setRecipientName(preset.value)}
                    >
                      {t(preset.label)}
                    </Button>
                  ))}
                </div>
                <Input
                  aria-label={t('delivery.recipientNameAria')}
                  placeholder={t('delivery.recipient.typeName')}
                  value={isPreset ? '' : recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                />
                <Input
                  aria-label={t('delivery.noteAria')}
                  placeholder={t('delivery.notePlaceholder')}
                  value={deliveryNote}
                  onChange={(e) => setDeliveryNote(e.target.value)}
                />
              </div>

              {dec(order.amountToCollect).gt(0) ? (
                <div className="space-y-3">
                  <div className="bg-turmeric-light text-turmeric-foreground flex items-center justify-between gap-3 rounded-lg px-3.5 py-2.5">
                    <span className="text-sm font-semibold">{t('delivery.amountToCollect')}</span>
                    <span className="font-display money-num text-xl font-extrabold">
                      {formatMoney(order.amountToCollect)}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      type="button"
                      variant={collectMethod === 'CASH' ? 'default' : 'outline'}
                      aria-pressed={collectMethod === 'CASH'}
                      onClick={() => setCollectMethod('CASH')}
                    >
                      <Banknote className="size-4" aria-hidden />
                      {t('delivery.cash')}
                    </Button>
                    <Button
                      type="button"
                      variant={collectMethod === 'UPI_QR' ? 'default' : 'outline'}
                      aria-pressed={collectMethod === 'UPI_QR'}
                      onClick={() => setCollectMethod('UPI_QR')}
                    >
                      <QrCode className="size-4" aria-hidden />
                      {t('delivery.upiQr')}
                    </Button>
                  </div>
                  {collectMethod === 'UPI_QR' && (
                    <Field id="del-ref" label={t('delivery.upiReference')}>
                      <Input
                        id="del-ref"
                        value={upiRef}
                        onChange={(e) => setUpiRef(e.target.value)}
                        placeholder={t('delivery.upiRefPlaceholder')}
                        required
                      />
                    </Field>
                  )}
                </div>
              ) : (
                <p className="bg-sage text-primary flex items-center gap-2 rounded-lg p-3 text-sm font-semibold">
                  <CheckCircle2 className="size-5 shrink-0" aria-hidden />
                  {t('delivery.prepaidCollectNothing')}
                </p>
              )}

              {/* The code from the customer is needed, unless the shop approves without it. */}
              <div
                data-testid="delivery-otp-section"
                className="border-border space-y-2.5 rounded-lg border p-3"
              >
                <p className="flex items-center gap-2 text-sm font-bold">
                  <KeyRound className="text-primary size-4" aria-hidden />
                  {t('delivery.codeTitle')}
                  {isVerified && (
                    <Badge variant="success">
                      <ShieldCheck className="size-3" aria-hidden />
                      {t('delivery.codeChecked')}
                    </Badge>
                  )}
                </p>
                {!isVerified && (
                  <>
                    <ol className="text-muted-foreground list-decimal space-y-1 pl-5 text-sm">
                      <li>{t('delivery.codeStepOpen')}</li>
                      <li>{t('delivery.codeStepType')}</li>
                    </ol>
                    <div className="flex items-center gap-2">
                      <Input
                        aria-label={t('delivery.codeTitle')}
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        placeholder={t('delivery.otpPlaceholder')}
                        value={otpInput}
                        onChange={(e) => {
                          const typed = e.target.value.replace(/\D/g, '')
                          setOtpInput(typed)
                          // The sixth digit checks the code, so the rider has one tap less.
                          if (typed.length === 6) handleVerifyOtp(typed)
                        }}
                        className="money-num min-w-0 flex-1 tracking-widest placeholder:tracking-normal"
                      />
                      <Button
                        type="button"
                        loading={verifyOtp.isPending}
                        onClick={() => handleVerifyOtp(otpInput)}
                      >
                        {t('delivery.verifyOtp')}
                      </Button>
                    </div>
                    <div className="border-border/70 flex flex-wrap items-center justify-between gap-2 border-t pt-2.5">
                      <p className="min-w-0 flex-1 basis-48 text-sm">{t('delivery.codeNone')}</p>
                      {shopPhone && (
                        <Button asChild size="sm" variant="outline" className="pointer-coarse:h-11">
                          <a href={`tel:+91${shopPhone}`}>
                            <Phone aria-hidden />
                            {t('delivery.callShop')}
                          </a>
                        </Button>
                      )}
                    </div>
                  </>
                )}
              </div>

              <TakeBagPhoto key={order.orderId} order={order} />
            </div>

            <div className={SHEET_FOOT}>
              {dialogError && <FormMessage tone="error">{dialogError}</FormMessage>}
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" size="lg" onClick={onClose}>
                  {t('common.cancel')}
                </Button>
                <Button
                  size="lg"
                  className="px-3 leading-tight whitespace-normal"
                  loading={markDelivered.isPending}
                  onClick={handleConfirm}
                >
                  {t('delivery.markDelivered')}
                </Button>
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}

interface FailOrderDialogProps {
  order: DeliveryOrder | null
  onClose: () => void
}

/** `value` is what gets saved with the order; the rider sees the translated label. */
const FAIL_REASONS = [
  { value: 'Customer not at home', label: 'delivery.reasons.notHome' },
  { value: 'Phone not reachable', label: 'delivery.reasons.noPhone' },
  { value: 'Address not found', label: 'delivery.reasons.noAddress' },
  { value: 'Customer refused', label: 'delivery.reasons.refused' },
  { value: 'Other', label: 'delivery.reasons.other' },
] as const

export function FailOrderDialog({ order, onClose }: FailOrderDialogProps) {
  const { t } = useTranslation()
  const markFailed = useMarkFailed()
  const [selectedReason, setSelectedReason] = useState<string>('')
  const [note, setNote] = useState('')
  const [dialogError, setDialogError] = useState<string | null>(null)

  useEffect(() => {
    setSelectedReason('')
    setNote('')
    setDialogError(null)
  }, [order])

  const finalReason =
    selectedReason === 'Other'
      ? note.trim() || 'Other'
      : note.trim()
        ? `${selectedReason} — ${note.trim()}`
        : selectedReason

  const handleConfirm = () => {
    if (!order || !selectedReason) return
    if (selectedReason === 'Other' && note.trim().length < 2) {
      setDialogError(t('delivery.failNoteNeeded'))
      return
    }
    setDialogError(null)
    markFailed.mutate(
      { orderId: order.orderId, reason: finalReason },
      {
        onSuccess: () => {
          toast.info(t('delivery.unableToast'))
          onClose()
        },
        onError: (err) => setDialogError(toApiError(err).message),
      },
    )
  }

  return (
    <Sheet open={Boolean(order)} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="bottom" className={SHEET}>
        {order && (
          <>
            <SheetHeader className="px-4">
              <SheetTitle>{t('delivery.unableTitle', { id: order.orderId })}</SheetTitle>
            </SheetHeader>

            <div className={SHEET_BODY}>
              <div className="flex flex-wrap gap-2">
                {FAIL_REASONS.map((reason) => (
                  <Button
                    key={reason.value}
                    type="button"
                    size="sm"
                    variant={selectedReason === reason.value ? 'destructive' : 'outline'}
                    aria-pressed={selectedReason === reason.value}
                    className={CHIP}
                    onClick={() => setSelectedReason(reason.value)}
                  >
                    {t(reason.label)}
                  </Button>
                ))}
              </div>
              <Field id="fail-note" label={t('delivery.failNoteLabel')}>
                <Input
                  id="fail-note"
                  placeholder={t('delivery.failNotePlaceholder')}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </Field>
            </div>

            <div className={SHEET_FOOT}>
              {dialogError && <FormMessage tone="error">{dialogError}</FormMessage>}
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" size="lg" onClick={onClose}>
                  {t('common.cancel')}
                </Button>
                <Button
                  variant="destructive"
                  size="lg"
                  className="px-3 leading-tight whitespace-normal"
                  disabled={!selectedReason}
                  loading={markFailed.isPending}
                  onClick={handleConfirm}
                >
                  {t('delivery.unableToDeliver')}
                </Button>
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
