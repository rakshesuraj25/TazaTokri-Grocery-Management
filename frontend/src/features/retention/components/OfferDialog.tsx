import { useState, type ChangeEvent, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Field } from '@/components/Field'
import { FormMessage } from '@/components/FormMessage'
import { SELECT_CLASS } from '@/components/formStyles'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { toApiError } from '@/lib/api'
import { addDaysIST, todayIST } from '@/lib/dates'
import { useCreatePromo, useUpdatePromo, type PromoDiscountType, type PromoOffer } from '../api'

function startValues(offer: PromoOffer | null) {
  const today = todayIST()
  return {
    name: offer?.name ?? '',
    code: offer?.code ?? '',
    description: offer?.description ?? '',
    discountType: (offer?.discountType ?? 'PERCENTAGE') as PromoDiscountType,
    discountValue: String(offer?.discountValue ?? 10),
    minOrderAmount: String(offer?.minOrderAmount ?? 150),
    maxDiscountAmount: offer ? String(offer.maxDiscountAmount ?? '') : '50',
    startsAt: offer?.startsAt.slice(0, 16) ?? `${today}T00:00`,
    expiresAt: offer?.expiresAt.slice(0, 16) ?? `${addDaysIST(today, 14)}T23:59`,
    maxTotalUses: String(offer?.maxTotalUses ?? ''),
    maxUsesPerCustomer: String(offer?.maxUsesPerCustomer ?? 1),
  }
}

/** Makes a new offer, or changes `offer`. */
export function OfferDialog({ offer, onClose }: { offer: PromoOffer | null; onClose: () => void }) {
  const { t } = useTranslation()
  const createPromo = useCreatePromo()
  const updatePromo = useUpdatePromo()
  const [form, setForm] = useState(() => startValues(offer))
  const [error, setError] = useState<string | null>(null)

  const change =
    (field: keyof typeof form) => (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      const value = field === 'code' ? e.target.value.toUpperCase() : e.target.value
      setForm((now) => ({ ...now, [field]: value }))
    }

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    const isPercentage = form.discountType === 'PERCENTAGE'
    const discountValue = Number(form.discountValue)

    if (!form.name.trim() || !form.code.trim()) {
      setError(t('retention.errRequired'))
      return
    }
    if (!Number.isFinite(discountValue) || discountValue <= 0) {
      setError(t('retention.errValue'))
      return
    }
    if (isPercentage && discountValue > 100) {
      setError(t('retention.errPctMax'))
      return
    }

    const withSeconds = (dateTime: string) => (dateTime.length === 16 ? `${dateTime}:00` : dateTime)
    const body = {
      name: form.name.trim(),
      code: form.code.trim(),
      description: form.description.trim() || undefined,
      discountType: form.discountType,
      discountValue,
      minOrderAmount: Number(form.minOrderAmount || 0),
      maxDiscountAmount:
        isPercentage && form.maxDiscountAmount.trim() ? Number(form.maxDiscountAmount) : null,
      startsAt: withSeconds(form.startsAt),
      expiresAt: withSeconds(form.expiresAt),
      maxTotalUses: form.maxTotalUses.trim() ? Number(form.maxTotalUses) : null,
      maxUsesPerCustomer: Number(form.maxUsesPerCustomer || 1),
      enabled: offer?.enabled ?? true,
    }

    try {
      if (offer) await updatePromo.mutateAsync({ id: offer.id, body })
      else await createPromo.mutateAsync(body)
      toast.success(offer ? t('retention.updatedToast') : t('retention.createdToast'))
      onClose()
    } catch (err) {
      setError(toApiError(err).message)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {offer
              ? t('retention.editOfferTitle', { code: offer.code })
              : t('retention.createOfferTitle')}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSave} noValidate className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field id="promo-name" label={t('retention.offerNameLabel')}>
              <Input id="promo-name" value={form.name} onChange={change('name')} />
            </Field>
            <Field id="promo-code" label={t('retention.promoCodeLabel')}>
              <Input id="promo-code" value={form.code} onChange={change('code')} />
            </Field>
            <Field id="promo-desc" label={t('retention.descOptional')} className="sm:col-span-2">
              <Input id="promo-desc" value={form.description} onChange={change('description')} />
            </Field>
            <Field id="promo-type" label={t('retention.typeLabel')}>
              <select
                id="promo-type"
                value={form.discountType}
                onChange={change('discountType')}
                className={SELECT_CLASS}
              >
                <option value="PERCENTAGE">{t('retention.typePct')}</option>
                <option value="FIXED">{t('retention.typeFixed')}</option>
              </select>
            </Field>
            <Field id="promo-val" label={t('retention.discountValueLabel')}>
              <Input
                id="promo-val"
                type="number"
                inputMode="decimal"
                min="0.01"
                step="0.01"
                value={form.discountValue}
                onChange={change('discountValue')}
              />
            </Field>
            {form.discountType === 'PERCENTAGE' && (
              <Field id="promo-max-disc" label={t('retention.maxDiscountLabel')}>
                <Input
                  id="promo-max-disc"
                  type="number"
                  inputMode="decimal"
                  min="1"
                  value={form.maxDiscountAmount}
                  onChange={change('maxDiscountAmount')}
                />
              </Field>
            )}
            <Field id="promo-min" label={t('retention.minOrderLabel')}>
              <Input
                id="promo-min"
                type="number"
                inputMode="decimal"
                min="0"
                step="1"
                value={form.minOrderAmount}
                onChange={change('minOrderAmount')}
              />
            </Field>
            <Field id="promo-start" label={t('retention.startsAtLabel')}>
              <Input
                id="promo-start"
                type="datetime-local"
                value={form.startsAt}
                onChange={change('startsAt')}
              />
            </Field>
            <Field id="promo-end" label={t('retention.expiresAtLabel')}>
              <Input
                id="promo-end"
                type="datetime-local"
                value={form.expiresAt}
                onChange={change('expiresAt')}
              />
            </Field>
            <Field id="promo-max-uses" label={t('retention.maxTotalUsesLabel')}>
              <Input
                id="promo-max-uses"
                type="number"
                inputMode="numeric"
                min="1"
                placeholder={t('retention.unlimitedPlaceholder')}
                value={form.maxTotalUses}
                onChange={change('maxTotalUses')}
              />
            </Field>
            <Field id="promo-per-cust" label={t('retention.perCustomerLabel')}>
              <Input
                id="promo-per-cust"
                type="number"
                inputMode="numeric"
                min="1"
                value={form.maxUsesPerCustomer}
                onChange={change('maxUsesPerCustomer')}
              />
            </Field>
          </div>

          <FormMessage tone="error">{error}</FormMessage>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" loading={createPromo.isPending || updatePromo.isPending}>
              {t('retention.saveOfferBtn')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
