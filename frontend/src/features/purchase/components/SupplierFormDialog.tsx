import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from '@/lib/zod'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { translateApiErrorMessage } from '@/lib/i18nFormatters'
import { useCreateSupplier, useUpdateSupplier } from '../hooks'
import type { SupplierSummary, SupplierType } from '../types'

interface FormValues {
  name: string
  type: SupplierType
  phone?: string
  address?: string
  notes?: string
}

/** Adds a supplier, or changes the details of `supplier`. */
export function SupplierFormDialog({
  supplier,
  onClose,
}: {
  supplier: SupplierSummary | null
  onClose: () => void
}) {
  const { t } = useTranslation()
  const createSupplier = useCreateSupplier()
  const updateSupplier = useUpdateSupplier()
  const [serverError, setServerError] = useState<string | null>(null)

  const schema = useMemo(
    () =>
      z.object({
        name: z.string().trim().min(2, t('suppliers.nameRequired')).max(100),
        type: z.enum(['FARMER', 'WHOLESALE_MARKET', 'OTHER']),
        phone: z
          .string()
          .trim()
          .optional()
          .refine((v) => !v || /^[6-9][0-9]{9}$/.test(v), t('suppliers.invalidPhone')),
        address: z.string().trim().max(255).optional(),
        notes: z.string().trim().max(500).optional(),
      }),
    [t],
  )

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: supplier?.name ?? '',
      type: supplier?.type ?? 'FARMER',
      phone: supplier?.phone ?? '',
      address: supplier?.address ?? '',
      notes: supplier?.notes ?? '',
    },
  })

  async function onSubmit(values: FormValues) {
    setServerError(null)
    const body = {
      name: values.name.trim(),
      type: values.type,
      phone: values.phone?.trim() || undefined,
      address: values.address?.trim() || undefined,
      notes: values.notes?.trim() || undefined,
    }
    try {
      if (supplier) {
        await updateSupplier.mutateAsync({ id: supplier.id, body })
        toast.success(t('suppliers.updatedToast'))
      } else {
        await createSupplier.mutateAsync(body)
        toast.success(t('staff.purchase.supplierAdded'))
      }
      onClose()
    } catch (err) {
      setServerError(translateApiErrorMessage(err, t))
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>
            {supplier
              ? t('suppliers.editSupplierTitle', { name: supplier.name })
              : t('suppliers.addSupplierTitle')}
          </DialogTitle>
        </DialogHeader>
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="grid grid-cols-1 gap-3 sm:grid-cols-2"
          noValidate
        >
          {serverError && (
            <p
              className="bg-tomato-light text-tomato rounded-lg p-3 text-sm sm:col-span-2"
              role="alert"
            >
              {serverError}
            </p>
          )}
          <div className="space-y-1 sm:col-span-2">
            <Label htmlFor="sup-name">{t('suppliers.supplierNameLabel')}</Label>
            <Input
              id="sup-name"
              aria-invalid={!!errors.name}
              placeholder={t('suppliers.supplierNamePlaceholder')}
              {...register('name')}
            />
            {errors.name && <p className="text-destructive text-xs">{errors.name.message}</p>}
          </div>
          <div className="space-y-1">
            <Label htmlFor="sup-type">{t('suppliers.supplierTypeLabel')}</Label>
            <select
              id="sup-type"
              {...register('type')}
              className="border-input bg-card h-11 w-full rounded-lg border px-3 text-base sm:text-sm"
            >
              <option value="FARMER">{t('suppliers.typeFarmer')}</option>
              <option value="WHOLESALE_MARKET">{t('suppliers.typeWholesaleMarket')}</option>
              <option value="OTHER">{t('suppliers.typeOther')}</option>
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="sup-phone">{t('suppliers.mobileNumberLabel')}</Label>
            <Input
              id="sup-phone"
              inputMode="tel"
              aria-invalid={!!errors.phone}
              placeholder={t('suppliers.mobilePlaceholder')}
              {...register('phone')}
            />
            {errors.phone && <p className="text-destructive text-xs">{errors.phone.message}</p>}
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label htmlFor="sup-address">{t('suppliers.addressLabel')}</Label>
            <Input
              id="sup-address"
              placeholder={t('suppliers.addressPlaceholder')}
              {...register('address')}
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label htmlFor="sup-notes">{t('suppliers.notesLabel')}</Label>
            <Input
              id="sup-notes"
              placeholder={t('suppliers.notesPlaceholder')}
              {...register('notes')}
            />
          </div>
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" loading={createSupplier.isPending || updateSupplier.isPending}>
              {supplier ? t('suppliers.saveChangesBtn') : t('suppliers.addSupplierTitle')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
