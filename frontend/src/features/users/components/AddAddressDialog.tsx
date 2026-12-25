import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from '@/lib/zod'
import { useTranslation } from 'react-i18next'
import { CheckCircle2 } from 'lucide-react'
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
import { Field } from '@/components/Field'
import { FormMessage } from '@/components/FormMessage'
import { toApiError } from '@/lib/api'
import { INDIAN_PIN_REGEX, isValidIndianPincode } from '@/lib/businessRules'
import { useCreateAddress } from '../hooks'
import type { CustomerAddress } from '../types'

const addressSchema = z.object({
  label: z.string().trim().min(2, 'addresses.fillThis').max(40),
  line1: z.string().trim().min(4, 'addresses.fillThis').max(150),
  line2: z.string().trim().max(150).optional(),
  landmark: z.string().trim().max(100).optional(),
  pincode: z.string().trim().regex(INDIAN_PIN_REGEX, 'addresses.invalidPincode'),
  deliveryInstructions: z.string().trim().max(255).optional(),
})

type AddressForm = z.infer<typeof addressSchema>

interface AddAddressDialogProps {
  open: boolean
  onClose: () => void
  onCreated?: (addr: CustomerAddress) => void
}

export function AddAddressDialog({ open, onClose, onCreated }: AddAddressDialogProps) {
  const { t } = useTranslation()
  const createAddr = useCreateAddress()
  const [serverError, setServerError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<AddressForm>({
    resolver: zodResolver(addressSchema),
    defaultValues: {
      label: 'Home',
      line1: '',
      line2: '',
      landmark: '',
      pincode: '',
      deliveryInstructions: '',
    },
  })

  const watchedPin = watch('pincode')?.trim() ?? ''
  const validPinEntered = isValidIndianPincode(watchedPin)

  const close = () => {
    reset()
    setServerError(null)
    onClose()
  }

  const onSubmit = (values: AddressForm) => {
    setServerError(null)
    createAddr.mutate(
      {
        label: values.label.trim(),
        line1: values.line1.trim(),
        line2: values.line2?.trim() || undefined,
        landmark: values.landmark?.trim() || undefined,
        pincode: values.pincode.trim(),
        deliveryInstructions: values.deliveryInstructions?.trim() || undefined,
      },
      {
        onSuccess: (addr) => {
          toast.success(t('common.save'))
          onCreated?.(addr)
          close()
        },
        onError: (err) => setServerError(toApiError(err).message),
      },
    )
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('addresses.add')}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-3">
          <Field
            id="addr-label"
            label={t('addresses.label')}
            error={errors.label?.message && t(errors.label.message)}
          >
            <Input id="addr-label" aria-invalid={!!errors.label} {...register('label')} />
          </Field>

          <Field
            id="addr-line1"
            label={t('addresses.line1')}
            error={errors.line1?.message && t(errors.line1.message)}
          >
            <Input
              id="addr-line1"
              autoComplete="address-line1"
              aria-invalid={!!errors.line1}
              {...register('line1')}
            />
          </Field>

          <Field id="addr-line2" label={`${t('addresses.line2')} (${t('common.optional')})`}>
            <Input id="addr-line2" autoComplete="address-line2" {...register('line2')} />
          </Field>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field
              id="addr-landmark"
              label={`${t('addresses.landmark')} (${t('common.optional')})`}
            >
              <Input id="addr-landmark" {...register('landmark')} />
            </Field>

            <div className="space-y-1.5">
              <Field
                id="addr-pin"
                label={t('addresses.pincode')}
                error={errors.pincode?.message && t(errors.pincode.message)}
              >
                <Input
                  id="addr-pin"
                  inputMode="numeric"
                  autoComplete="postal-code"
                  maxLength={6}
                  aria-invalid={!!errors.pincode}
                  {...register('pincode')}
                />
              </Field>
              {validPinEntered && (
                <p className="text-primary flex items-start gap-1 text-xs font-medium">
                  <CheckCircle2 className="mt-px size-3.5 shrink-0" aria-hidden />
                  {t('addresses.deliveryAvailableHint', { pincode: watchedPin })}
                </p>
              )}
            </div>
          </div>

          <Field
            id="addr-instructions"
            label={`${t('addresses.deliveryInstructions')} (${t('common.optional')})`}
          >
            <Input
              id="addr-instructions"
              placeholder={t('addresses.deliveryInstructionsPlaceholder')}
              {...register('deliveryInstructions')}
            />
          </Field>

          {serverError && <FormMessage tone="error">{serverError}</FormMessage>}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={close}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" loading={createAddr.isPending}>
              {t('common.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
