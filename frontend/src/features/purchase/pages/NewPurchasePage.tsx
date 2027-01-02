import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Controller, useFieldArray, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from '@/lib/zod'
import { useTranslation } from 'react-i18next'
import { Plus, ReceiptText, ShoppingBag, Trash2, Truck } from 'lucide-react'
import { toast } from 'sonner'
import { DatePicker } from '@/components/DatePicker'
import { VegetableSelect } from '@/components/VegetableSelect'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PageShell } from '@/components/layout/PageShell'
import { EstimatedAmount } from '@/components/MoneyDisplay'
import { PageHeader } from '@/components/PageHeader'
import { Panel } from '@/components/Panel'
import { useVegetables } from '@/features/catalog/hooks'
import { useVegetableName } from '@/hooks/useVegetableName'
import {
  addMoney,
  dec,
  formatMoney,
  isValidDecimal,
  mulMoney,
  sumMoney,
  toApiMoney,
  toApiQty,
} from '@/lib/money'
import { todayIST } from '@/lib/dates'
import { toApiError } from '@/lib/api'
import { translateUnit } from '@/lib/i18nFormatters'
import { aiApi } from '@/features/ai/api'
import { photoScore } from '@/features/ai/photoScore'
import { useCreatePurchase, useSuppliers } from '../hooks'
import type { PurchasePrefill } from '@/features/inventory/buyListApi'
import {
  InvoiceScannerCard,
  type VerifiedPurchaseDraftPayload,
} from '../components/InvoiceScannerCard'

const SELECT =
  'border-input bg-card aria-invalid:border-destructive h-11 w-full min-w-0 rounded-lg border px-3 text-base sm:text-sm'

const itemSchema = z.object({
  vegetableId: z.coerce.number().int().positive('common.required'),
  quantity: z
    .string()
    .trim()
    .refine((v) => isValidDecimal(v, 3) && dec(v).gt(0), 'staff.stock.positiveRequired'),
  ratePerUnit: z
    .string()
    .trim()
    .refine((v) => isValidDecimal(v, 2) && dec(v).gt(0), 'staff.stock.positiveRequired'),
})

const purchaseSchema = z
  .object({
    supplierId: z.coerce.number().int().positive('common.required'),
    purchaseDate: z.string().refine((d) => d <= todayIST(), 'staff.purchase.futureDateError'),
    transportCost: z
      .string()
      .trim()
      .refine((v) => isValidDecimal(v, 2) && dec(v).gte(0), 'purchases.transportInvalid'),
    invoiceNumber: z.string().trim().max(64).optional(),
    note: z.string().trim().max(200).optional(),
    items: z.array(itemSchema).min(1),
  })
  .refine(
    (v) => {
      const ids = v.items.map((i) => Number(i.vegetableId))
      return new Set(ids).size === ids.length
    },
    { path: ['items'], message: 'staff.purchase.duplicateVegError' },
  )

type PurchaseFormValues = z.output<typeof purchaseSchema>
type PurchaseFormInput = z.input<typeof purchaseSchema>

export default function NewPurchasePage() {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const navigate = useNavigate()
  const location = useLocation()
  // Filled in by "Start purchase" on the buy list, or by a form the assistant prepared.
  const prefill = (location.state as { buyListPrefill?: PurchasePrefill } | null)?.buyListPrefill
  const suppliers = useSuppliers(true)
  const vegetables = useVegetables()
  const createPurchase = useCreatePurchase()
  const [serverError, setServerError] = useState<string | null>(null)
  const [idempotencyKey] = useState(() =>
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `pur-${Date.now()}-${Math.random()}`,
  )

  const {
    register,
    control,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<PurchaseFormInput, unknown, PurchaseFormValues>({
    resolver: zodResolver(purchaseSchema),
    defaultValues: {
      supplierId: prefill?.supplierId ?? 0,
      purchaseDate: todayIST(),
      transportCost: prefill?.transportCost || '0',
      invoiceNumber: '',
      note: '',
      items: prefill?.items.length
        ? prefill.items
        : [{ vegetableId: 0, quantity: '', ratePerUnit: '' }],
    },
  })

  const { fields, append, remove, replace } = useFieldArray({ control, name: 'items' })

  // The dropdown options arrive after the first render, so apply the buy-list prefill again once
  // suppliers and vegetables have loaded; otherwise the selects show the empty choice.
  // The page may already be open when the assistant fills in another form, so remember which one was applied.
  const prefillApplied = useRef<PurchasePrefill | null>(null)
  useEffect(() => {
    if (!prefill || prefillApplied.current === prefill || !suppliers.data || !vegetables.data)
      return
    prefillApplied.current = prefill
    setValue('supplierId', prefill.supplierId ?? 0)
    if (prefill.items.length) replace(prefill.items)
  }, [prefill, suppliers.data, vegetables.data, setValue, replace])

  const photoRead = useRef<VerifiedPurchaseDraftPayload['photoRead']>(undefined)

  const handleApplyAiDraft = (payload: VerifiedPurchaseDraftPayload) => {
    photoRead.current = payload.photoRead
    if (payload.matchedSupplierId) {
      setValue('supplierId', payload.matchedSupplierId, { shouldDirty: true })
    }
    if (payload.purchaseDate && payload.purchaseDate <= todayIST()) {
      setValue('purchaseDate', payload.purchaseDate, { shouldDirty: true })
    }
    setValue('transportCost', payload.transportCost || '0', { shouldDirty: true })
    if (payload.note) {
      setValue('note', payload.note.slice(0, 200), { shouldDirty: true })
    }

    // Merge duplicate vegetable lines so uk_purchase_veg constraint is respected
    const mergedMap = new Map<
      number,
      { vegetableId: number; quantity: string; ratePerUnit: string }
    >()
    for (const item of payload.items) {
      const existing = mergedMap.get(item.vegetableId)
      if (existing) {
        const sumQty = dec(existing.quantity || 0).plus(dec(item.quantity || 0))
        existing.quantity = sumQty.toFixed(3).replace(/\.?0+$/, '')
      } else {
        mergedMap.set(item.vegetableId, { ...item })
      }
    }
    const mergedItems = Array.from(mergedMap.values())
    if (mergedItems.length > 0) {
      replace(mergedItems)
    }
  }
  const itemsWatch = watch('items')
  const transportWatch = watch('transportCost')

  // Display-only estimate of total purchase cost
  const itemsSubtotal = sumMoney(
    itemsWatch.map((i) => mulMoney(i.quantity || 0, i.ratePerUnit || 0)),
  )
  const transportNum = dec(transportWatch || 0)
  const estimatedTotal = addMoney(itemsSubtotal, transportNum)

  const onSubmit = (values: PurchaseFormValues) => {
    setServerError(null)
    createPurchase.mutate(
      {
        supplierId: values.supplierId,
        purchaseDate: values.purchaseDate,
        transportCost: toApiMoney(values.transportCost),
        invoiceNumber: values.invoiceNumber?.trim() || undefined,
        idempotencyKey,
        note: values.note?.trim() || undefined,
        items: values.items.map((i) => ({
          vegetableId: i.vegetableId,
          quantity: toApiQty(i.quantity),
          ratePerUnit: toApiMoney(i.ratePerUnit),
        })),
      },
      {
        onSuccess: () => {
          const read = photoRead.current
          // Only the two counts go to our server. The purchase is saved already, so a failure here does not matter.
          if (read)
            aiApi.billPhotoChecked(read.id, photoScore(read.lines, values.items)).catch(() => {})
          toast.success(t('staff.purchase.purchaseSaved'))
          navigate('/staff/purchases')
        },
        onError: (err) => setServerError(toApiError(err).message),
      },
    )
  }

  // Sorted by the name on screen, so a vegetable is found by its first letter in every language.
  const choices = useMemo(
    () => (vegetables.data ?? []).slice().sort((a, b) => name(a).localeCompare(name(b))),
    [vegetables.data, name],
  )
  const filledRows = itemsWatch.filter(
    (i) => Number(i.vegetableId) > 0 && dec(i.quantity || 0).gt(0),
  ).length

  return (
    <PageShell>
      <PageHeader
        title={t('staff.purchase.newPurchase')}
        breadcrumbs={[
          { label: t('staff.purchase.purchasesTitle'), to: '/staff/purchases' },
          { label: t('staff.purchase.newPurchase') },
        ]}
      />

      <InvoiceScannerCard vegetables={vegetables.data ?? []} onApplyToForm={handleApplyAiDraft} />

      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]"
      >
        <div className="min-w-0 space-y-4">
          <Panel
            title={t('purchases.details')}
            icon={<Truck className="text-primary" aria-hidden />}
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,0.9fr)]">
              <div className="space-y-1.5">
                <Label htmlFor="pur-supplier">{t('staff.purchase.supplier')}</Label>
                <select
                  id="pur-supplier"
                  aria-invalid={!!errors.supplierId}
                  className={SELECT}
                  {...register('supplierId')}
                >
                  <option value={0}>{t('purchases.chooseSupplier')}</option>
                  {(suppliers.data ?? []).map((s) => (
                    <option key={String(s.id)} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <FieldError message={errors.supplierId?.message} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pur-date">{t('staff.purchase.purchaseDate')}</Label>
                <Controller
                  control={control}
                  name="purchaseDate"
                  render={({ field }) => (
                    <DatePicker
                      id="pur-date"
                      label={t('staff.purchase.purchaseDate')}
                      value={field.value}
                      onChange={field.onChange}
                      max={todayIST()}
                      className="w-full"
                    />
                  )}
                />
                <FieldError message={errors.purchaseDate?.message} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pur-invoice">{t('purchases.invoice')}</Label>
                <Input
                  id="pur-invoice"
                  placeholder={t('purchases.invoiceExample')}
                  {...register('invoiceNumber')}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pur-transport">{t('staff.purchase.transportCost')}</Label>
                <Input
                  id="pur-transport"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  aria-invalid={!!errors.transportCost}
                  {...register('transportCost')}
                />
                <FieldError message={errors.transportCost?.message} />
              </div>
              <div className="space-y-1.5 sm:col-span-2 lg:col-span-4">
                <Label htmlFor="pur-note">
                  {t('staff.stock.note')} ({t('common.optional')})
                </Label>
                <Input id="pur-note" {...register('note')} />
              </div>
            </div>
          </Panel>

          <Panel
            title={t('staff.purchase.items')}
            icon={<ShoppingBag className="text-primary" aria-hidden />}
          >
            {/* Column names once on a wide screen; on a phone the boxes say it themselves. */}
            <div className="text-muted-foreground hidden gap-2 px-2.5 text-xs font-semibold md:grid md:grid-cols-[minmax(0,1fr)_7.5rem_8rem_6rem_2.75rem] 2xl:grid-cols-[minmax(0,1fr)_9rem_9rem_8rem_2.75rem]">
              <span>{t('staff.purchase.vegetable')}</span>
              <span>{t('staff.stock.quantity')}</span>
              <span>{t('staff.purchase.ratePerUnit')}</span>
              <span className="text-right">{t('staff.purchase.lineCost')}</span>
            </div>

            <div className="space-y-2">
              {fields.map((field, idx) => {
                const row = itemsWatch[idx]
                const chosen = choices.find((v) => String(v.id) === String(row?.vegetableId))
                const qtyOk = row?.quantity && dec(row.quantity).gt(0)
                const rateOk = row?.ratePerUnit && dec(row.ratePerUnit).gt(0)
                const lineSub = qtyOk && rateOk ? mulMoney(row.quantity, row.ratePerUnit) : dec(0)
                const shareTransport =
                  itemsSubtotal.gt(0) && lineSub.gt(0)
                    ? transportNum.mul(lineSub).div(itemsSubtotal)
                    : dec(0)
                const landedCost =
                  qtyOk && rateOk ? lineSub.plus(shareTransport).div(dec(row.quantity)) : null
                const rowErrors = errors.items?.[idx]
                const unit = chosen ? translateUnit(chosen.baseUnit, t) : ''

                return (
                  <div
                    key={field.id}
                    className="hover:border-primary/30 rounded-lg border p-2.5 transition-colors"
                  >
                    <div className="grid grid-cols-2 items-center gap-2 md:grid-cols-[minmax(0,1fr)_7.5rem_8rem_6rem_2.75rem] 2xl:grid-cols-[minmax(0,1fr)_9rem_9rem_8rem_2.75rem]">
                      <Controller
                        control={control}
                        name={`items.${idx}.vegetableId`}
                        render={({ field: box }) => (
                          <VegetableSelect
                            label={t('staff.purchase.vegetable')}
                            placeholder={t('purchases.chooseVegetable')}
                            vegetables={choices}
                            value={box.value as string | number}
                            onChange={box.onChange}
                            hint={(v) => translateUnit(v.baseUnit, t)}
                            invalid={!!rowErrors?.vegetableId}
                            className="max-md:col-span-2"
                          />
                        )}
                      />

                      <Input
                        type="number"
                        inputMode="decimal"
                        step="0.1"
                        min="0.001"
                        placeholder={
                          unit
                            ? `${t('staff.stock.quantity')} (${unit})`
                            : t('staff.stock.quantity')
                        }
                        aria-label={t('staff.purchase.quantity')}
                        aria-invalid={!!rowErrors?.quantity}
                        {...register(`items.${idx}.quantity`)}
                      />

                      <Input
                        type="number"
                        inputMode="decimal"
                        step="0.01"
                        min="0.01"
                        placeholder={unit ? `₹ / ${unit}` : t('staff.purchase.ratePerUnit')}
                        aria-label={t('staff.purchase.ratePerUnit')}
                        aria-invalid={!!rowErrors?.ratePerUnit}
                        {...register(`items.${idx}.ratePerUnit`)}
                      />

                      <span className="money-num font-semibold md:text-right">
                        {lineSub.gt(0) ? formatMoney(lineSub.toFixed(2)) : '—'}
                      </span>

                      {fields.length > 1 ? (
                        <button
                          type="button"
                          onClick={() => remove(idx)}
                          aria-label={t('common.delete')}
                          title={t('common.delete')}
                          className="touch-target text-muted-foreground hover:bg-tomato-light hover:text-tomato inline-flex items-center justify-center justify-self-end rounded-lg transition-colors"
                        >
                          <Trash2 className="size-4" aria-hidden />
                        </button>
                      ) : (
                        <span aria-hidden />
                      )}
                    </div>
                    <FieldError
                      message={
                        rowErrors?.vegetableId
                          ? 'purchases.chooseVegetable'
                          : (rowErrors?.quantity?.message ?? rowErrors?.ratePerUnit?.message)
                      }
                    />
                    {landedCost && transportNum.gt(0) && (
                      <p className="text-muted-foreground mt-1.5 text-xs">
                        {t('staff.purchase.landedCostPreview')}{' '}
                        <span className="money-num text-foreground font-semibold">
                          {formatMoney(landedCost.toFixed(2))}
                        </span>
                      </p>
                    )}
                  </div>
                )
              })}
            </div>

            <FieldError message={errors.items?.root?.message} />

            <Button
              type="button"
              variant="outline"
              className="w-full border-dashed"
              onClick={() => append({ vegetableId: 0, quantity: '', ratePerUnit: '' })}
            >
              <Plus aria-hidden />
              {t('staff.purchase.addItem')}
            </Button>
          </Panel>
        </div>

        <Panel
          title={t('purchases.summary')}
          icon={<ReceiptText className="text-primary" aria-hidden />}
          className="xl:sticky xl:top-18"
        >
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">{t('orders.items')}</dt>
              <dd className="money-num font-semibold">{filledRows}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">{t('purchases.vegetablesCost')}</dt>
              <dd className="money-num">{formatMoney(itemsSubtotal.toFixed(2))}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">{t('purchases.transport')}</dt>
              <dd className="money-num">{formatMoney(transportNum.toFixed(2))}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-3 border-t pt-2">
              <dt className="font-semibold">{t('staff.purchase.totalCost')}</dt>
              <dd>
                <EstimatedAmount
                  value={estimatedTotal.toFixed(2)}
                  className="font-display text-primary text-xl font-extrabold"
                />
              </dd>
            </div>
          </dl>
          {serverError && (
            <p role="alert" className="bg-tomato-light text-tomato rounded-lg p-3 text-sm">
              {serverError}
            </p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <Button asChild variant="outline">
              <Link to="/staff/purchases">{t('common.cancel')}</Link>
            </Button>
            <Button type="submit" loading={createPurchase.isPending}>
              {t('common.save')}
            </Button>
          </div>
        </Panel>
      </form>
    </PageShell>
  )
}

/** `message` is the name of a text, so the error follows the chosen language. */
function FieldError({ message }: { message?: string }) {
  const { t } = useTranslation()
  if (!message) return null
  return (
    <p role="alert" className="text-destructive mt-1 text-xs font-medium">
      {t(message)}
    </p>
  )
}
