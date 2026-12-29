import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from '@/lib/zod'
import { useTranslation } from 'react-i18next'
import { AlertTriangle } from 'lucide-react'
import { toast } from 'sonner'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { useVegetableName } from '@/hooks/useVegetableName'
import { dec, isValidDecimal, toApiMoney } from '@/lib/money'
import { toApiError } from '@/lib/api'
import type { StaffCatalogItem } from '@/features/catalog/types'
import { usePriceSuggestion, useSetPrice } from '../hooks'
import { translateUnit } from '@/lib/i18nFormatters'

export { PriceHistorySheet } from './PriceHistorySheet'

const priceSchema = z.object({
  pricePerUnit: z
    .string()
    .trim()
    .refine((v) => isValidDecimal(v, 2) && dec(v).gt(0), 'staff.stock.positiveRequired'),
  note: z.string().trim().max(200).optional(),
})
type PriceForm = z.infer<typeof priceSchema>

interface SetPriceDialogProps {
  vegetable: StaffCatalogItem | null
  onClose: () => void
}

export function SetPriceDialog({ vegetable, onClose }: SetPriceDialogProps) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const setPrice = useSetPrice()
  const suggestion = usePriceSuggestion(vegetable?.id)
  const [serverError, setServerError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm<PriceForm>({
    resolver: zodResolver(priceSchema),
    values: {
      pricePerUnit:
        vegetable?.pricePerUnit !== null && vegetable?.pricePerUnit !== undefined
          ? String(vegetable.pricePerUnit)
          : '',
      note: '',
    },
  })

  const enteredPrice = watch('pricePerUnit')
  const landedCost = suggestion.data?.averageLandedCost
  const belowCost =
    landedCost !== undefined &&
    isValidDecimal(enteredPrice || '', 2) &&
    dec(enteredPrice).gt(0) &&
    dec(enteredPrice).lt(dec(landedCost))

  const close = () => {
    reset()
    setServerError(null)
    onClose()
  }

  const onSubmit = (values: PriceForm) => {
    if (!vegetable) return
    setServerError(null)
    setPrice.mutate(
      {
        vegId: vegetable.id,
        body: {
          pricePerUnit: toApiMoney(values.pricePerUnit),
          note: values.note?.trim() || undefined,
        },
      },
      {
        onSuccess: () => {
          toast.success(t('pricing.quickUpdated', { name: name(vegetable) }))
          close()
        },
        onError: (err) => setServerError(toApiError(err).message),
      },
    )
  }

  return (
    <Dialog open={Boolean(vegetable)} onOpenChange={(open) => !open && close()}>
      <DialogContent>
        {vegetable && (
          <>
            <DialogHeader>
              <DialogTitle>
                {t('staff.pricing.setPrice')} — {name(vegetable)} (
                {translateUnit(vegetable.baseUnit, t)})
              </DialogTitle>
            </DialogHeader>

            <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
              {serverError && (
                <p role="alert" className="bg-tomato-light text-tomato rounded-lg p-3 text-sm">
                  {serverError}
                </p>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="price-input">
                  {t('staff.pricing.currentPrice')} (₹ / {translateUnit(vegetable.baseUnit, t)})
                </Label>
                <Input
                  id="price-input"
                  type="number"
                  step="0.5"
                  min="0.01"
                  aria-invalid={!!errors.pricePerUnit}
                  {...register('pricePerUnit')}
                />
                {errors.pricePerUnit?.message && (
                  <p role="alert" className="text-destructive text-xs font-medium">
                    {t(errors.pricePerUnit.message, { defaultValue: errors.pricePerUnit.message })}
                  </p>
                )}
              </div>

              {belowCost && (
                <div className="bg-turmeric-light text-turmeric-foreground flex items-center gap-2 rounded-lg p-3 text-xs font-medium">
                  <AlertTriangle className="size-4 shrink-0" aria-hidden />
                  <span>
                    {t('staff.pricing.belowCostWarning')} (<MoneyDisplay value={landedCost} />)
                  </span>
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="price-note">{t('staff.pricing.note')}</Label>
                <Input id="price-note" {...register('note')} />
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={close}>
                  {t('common.cancel')}
                </Button>
                <Button type="submit" loading={setPrice.isPending}>
                  {t('common.save')}
                </Button>
              </DialogFooter>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
