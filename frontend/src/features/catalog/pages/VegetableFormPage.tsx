import { useEffect, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { Leaf, Plus, Scale, Trash2 } from 'lucide-react'
import { useFieldArray, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { z } from '@/lib/zod'
import { ErrorState } from '@/components/EmptyState'
import { Field } from '@/components/Field'
import { FormMessage } from '@/components/FormMessage'
import { SELECT_CLASS } from '@/components/formStyles'
import { PageShell } from '@/components/layout/PageShell'
import { PageHeader } from '@/components/PageHeader'
import { Panel } from '@/components/Panel'
import { ListSkeleton } from '@/components/Skeletons'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { VegetableImage } from '@/components/VegetableImage'
import { useVegetableName } from '@/hooks/useVegetableName'
import { toApiError } from '@/lib/api'
import { translateCategory, translateUnit } from '@/lib/i18nFormatters'
import { dec, isValidDecimal, toApiQty } from '@/lib/money'
import { isOwnPhoto } from '@/lib/ownPhoto'
import { cn } from '@/lib/utils'
import { useCategories, useCreateVegetable, useUpdateVegetable, useVegetable } from '../hooks'
import type { BaseUnit } from '../types'
import { VegetablePhotoButtons } from '../components/VegetablePhotoButtons'

// The messages are translation keys.
const unitRowSchema = z.object({
  label: z.string().trim().min(1, 'common.required').max(40),
  quantityInBaseUnit: z
    .string()
    .trim()
    .refine((v) => isValidDecimal(v, 3) && dec(v).gt(0), 'staff.stock.positiveRequired'),
  defaultOption: z.boolean(),
})

const createVegSchema = z
  .object({
    nameEn: z.string().trim().min(2, 'common.required').max(80),
    nameMr: z.string().trim().max(80).optional(),
    nameHi: z.string().trim().max(80).optional(),
    cameFrom: z.string().trim().max(60).optional(),
    imageUrl: z.string().trim().max(500).optional(),
    categoryId: z.coerce.number().int().positive('common.required'),
    baseUnit: z.enum(['KG', 'PIECE', 'BUNCH']),
    units: z.array(unitRowSchema).min(1),
  })
  .refine((v) => v.units.filter((u) => u.defaultOption).length === 1, {
    path: ['units'],
    message: 'staff.catalog.oneDefaultError',
  })

type VegFormValues = z.output<typeof createVegSchema>
type VegFormInput = z.input<typeof createVegSchema>

export default function VegetableFormPage() {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const { id } = useParams<{ id?: string }>()
  const isEdit = Boolean(id)
  const navigate = useNavigate()

  const categories = useCategories()
  const existing = useVegetable(id)
  const createVeg = useCreateVegetable()
  const updateVeg = useUpdateVegetable(id ?? '')
  const [serverError, setServerError] = useState<string | null>(null)

  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, dirtyFields },
  } = useForm<VegFormInput, unknown, VegFormValues>({
    resolver: zodResolver(createVegSchema),
    defaultValues: {
      nameEn: '',
      nameMr: '',
      nameHi: '',
      cameFrom: '',
      imageUrl: '',
      categoryId: 0,
      baseUnit: 'KG',
      units: [
        { label: '250g', quantityInBaseUnit: '0.25', defaultOption: false },
        { label: '500g', quantityInBaseUnit: '0.5', defaultOption: true },
        { label: '1 kg', quantityInBaseUnit: '1', defaultOption: false },
      ],
    },
  })

  const { fields, append, remove } = useFieldArray({ control, name: 'units' })
  const unitsWatch = watch('units')
  const hasOwnPhoto = isOwnPhoto(existing.data?.imageUrl)

  useEffect(() => {
    if (isEdit && existing.data) {
      const v = existing.data
      const saved = {
        nameEn: v.nameEn,
        nameMr: v.nameMr ?? '',
        nameHi: v.nameHi ?? '',
        cameFrom: v.cameFrom ?? '',
        imageUrl: v.imageUrl ?? '',
        categoryId: v.categoryId,
        baseUnit: v.baseUnit,
        units: v.units.map((u) => ({
          label: u.label,
          quantityInBaseUnit: String(u.quantityInBaseUnit),
          defaultOption: u.defaultOption,
        })),
      }
      // A new photo loads the vegetable again; what was typed meanwhile stays.
      reset(saved, { keepDirtyValues: true })
    }
  }, [isEdit, existing.data, reset])

  const selectDefaultUnit = (index: number) => {
    unitsWatch.forEach((_, idx) => {
      setValue(`units.${idx}.defaultOption`, idx === index)
    })
  }

  const onSubmit = (values: VegFormValues) => {
    setServerError(null)
    const details = {
      nameEn: values.nameEn.trim(),
      nameMr: values.nameMr?.trim() || undefined,
      nameHi: values.nameHi?.trim() || undefined,
      imageUrl: values.imageUrl?.trim() || undefined,
      categoryId: Number(values.categoryId),
    }
    const callbacks = {
      onSuccess: () => {
        toast.success(t('staff.catalog.vegSaved'))
        navigate('/staff/catalog')
      },
      onError: (err: unknown) => setServerError(toApiError(err).message),
    }
    if (isEdit) {
      // Only what somebody typed just now: saving another name must not make an old village look new.
      const cameFrom = dirtyFields.cameFrom ? (values.cameFrom?.trim() ?? '') : undefined
      updateVeg.mutate({ ...details, cameFrom }, callbacks)
      return
    }
    createVeg.mutate(
      {
        ...details,
        baseUnit: values.baseUnit as BaseUnit,
        units: values.units.map((u) => ({
          label: u.label.trim(),
          quantityInBaseUnit: toApiQty(u.quantityInBaseUnit),
          defaultOption: u.defaultOption,
        })),
      },
      callbacks,
    )
  }

  const errorText = (message?: string) =>
    message ? t(message, { defaultValue: message }) : undefined
  const sizeError =
    errors.units?.root?.message ??
    errors.units?.message ??
    (Array.isArray(errors.units) && errors.units.some(Boolean)
      ? 'staff.catalog.sizeRowError'
      : undefined)
  const title = isEdit ? t('staff.catalog.editVeg') : t('staff.catalog.addVeg')

  return (
    <PageShell>
      <PageHeader
        title={title}
        breadcrumbs={[{ label: t('staff.catalog.title'), to: '/staff/catalog' }, { label: title }]}
      />

      {isEdit && existing.isLoading ? (
        <ListSkeleton rows={5} />
      ) : isEdit && existing.isError ? (
        <ErrorState onRetry={() => void existing.refetch()} />
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
            <Panel
              title={t('staff.catalog.aboutVeg')}
              icon={<Leaf className="text-primary" aria-hidden />}
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Field
                  id="veg-en"
                  label={t('staff.catalog.nameEn')}
                  error={errorText(errors.nameEn?.message)}
                >
                  <Input id="veg-en" aria-invalid={!!errors.nameEn} {...register('nameEn')} />
                </Field>
                <Field id="veg-mr" label={t('staff.catalog.nameMr')}>
                  <Input id="veg-mr" {...register('nameMr')} />
                </Field>
                <Field id="veg-hi" label={t('staff.catalog.nameHi')}>
                  <Input id="veg-hi" {...register('nameHi')} />
                </Field>
              </div>
              {isEdit && (
                <Field
                  id="veg-from"
                  label={t('story.fromLabel')}
                  hint={t('story.fromHint')}
                  error={errors.cameFrom && t('story.fromTooLong')}
                >
                  <Input
                    id="veg-from"
                    placeholder={t('story.fromExample')}
                    {...register('cameFrom')}
                  />
                </Field>
              )}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field
                  id="veg-cat"
                  label={t('staff.catalog.category')}
                  error={errorText(errors.categoryId?.message)}
                >
                  <select
                    id="veg-cat"
                    aria-invalid={!!errors.categoryId}
                    className={SELECT_CLASS}
                    {...register('categoryId')}
                  >
                    <option value={0}>{t('staff.catalog.chooseCategory')}</option>
                    {(categories.data ?? []).map((c) => (
                      <option key={c.id} value={c.id}>
                        {translateCategory(c.name, t)}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field id="veg-base" label={t('staff.catalog.baseUnit')}>
                  <select
                    id="veg-base"
                    disabled={isEdit}
                    className={SELECT_CLASS}
                    {...register('baseUnit')}
                  >
                    <option value="KG">{translateUnit('KG', t)}</option>
                    <option value="PIECE">{translateUnit('PIECE', t)}</option>
                    <option value="BUNCH">{translateUnit('BUNCH', t)}</option>
                  </select>
                </Field>
              </div>
              <div className="flex items-start gap-3">
                <VegetableImage
                  nameEn={watch('nameEn') || 'Vegetable'}
                  imageUrl={
                    existing.data && hasOwnPhoto ? existing.data.imageUrl : watch('imageUrl')
                  }
                  size={isEdit ? 'lg' : 'md'}
                />
                <div className="min-w-0 flex-1 space-y-3">
                  {existing.data && (
                    <VegetablePhotoButtons
                      id={existing.data.id}
                      name={name(existing.data)}
                      imageUrl={existing.data.imageUrl}
                    />
                  )}
                  {/* The own photo goes before a link. */}
                  {!hasOwnPhoto && (
                    <Field
                      id="veg-img"
                      label={t('staff.catalog.imageUrl')}
                      hint={t('staff.catalog.imageUrlHint')}
                    >
                      <Input
                        id="veg-img"
                        type="url"
                        placeholder="https://..."
                        {...register('imageUrl')}
                      />
                    </Field>
                  )}
                </div>
              </div>
            </Panel>

            <Panel
              title={t('staff.catalog.sellingUnits')}
              description={
                isEdit ? t('staff.catalog.unitsImmutable') : t('staff.catalog.sellingUnitsHint')
              }
              icon={<Scale className="text-primary" aria-hidden />}
              action={
                !isEdit && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      append({ label: '', quantityInBaseUnit: '1', defaultOption: false })
                    }
                  >
                    <Plus aria-hidden />
                    {t('staff.catalog.addUnitRow')}
                  </Button>
                )
              }
            >
              {isEdit ? (
                <div className="flex flex-wrap gap-1.5">
                  {existing.data?.units.map((u) => (
                    <Badge key={u.id} variant={u.defaultOption ? 'default' : 'outline'}>
                      {u.label} ({u.quantityInBaseUnit})
                    </Badge>
                  ))}
                </div>
              ) : (
                <>
                  <div
                    className="text-muted-foreground -mb-1 grid grid-cols-[minmax(0,1fr)_7rem] gap-2 text-xs sm:grid-cols-[minmax(0,1fr)_8rem_9.5rem]"
                    aria-hidden
                  >
                    <span>{t('staff.catalog.unitLabel')}</span>
                    <span>
                      {t('staff.catalog.amountInUnit', {
                        unit: translateUnit(watch('baseUnit'), t),
                      })}
                    </span>
                  </div>
                  <ul className="space-y-3 sm:space-y-2">
                    {fields.map((f, idx) => (
                      <li
                        key={f.id}
                        className="grid grid-cols-[minmax(0,1fr)_7rem] items-center gap-2 sm:grid-cols-[minmax(0,1fr)_8rem_9.5rem]"
                      >
                        <Input
                          aria-label={t('staff.catalog.unitLabel')}
                          aria-invalid={!!errors.units?.[idx]?.label}
                          {...register(`units.${idx}.label`)}
                        />
                        <Input
                          type="number"
                          inputMode="decimal"
                          step="0.05"
                          min="0.001"
                          aria-label={t('staff.catalog.qtyInBase')}
                          aria-invalid={!!errors.units?.[idx]?.quantityInBaseUnit}
                          {...register(`units.${idx}.quantityInBaseUnit`)}
                        />
                        <div className="col-span-2 flex items-center justify-between gap-1 sm:col-span-1">
                          <button
                            type="button"
                            aria-pressed={Boolean(unitsWatch[idx]?.defaultOption)}
                            onClick={() => selectDefaultUnit(idx)}
                            className={cn(
                              'touch-target rounded-lg px-3 text-xs font-bold transition-colors',
                              unitsWatch[idx]?.defaultOption
                                ? 'bg-primary text-primary-foreground'
                                : 'bg-secondary text-secondary-foreground hover:bg-secondary/70',
                            )}
                          >
                            {t('staff.catalog.defaultOption')}
                          </button>
                          {fields.length > 1 && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={t('common.delete')}
                              onClick={() => remove(idx)}
                              className="text-muted-foreground hover:text-destructive"
                            >
                              <Trash2 aria-hidden />
                            </Button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                  <FormMessage tone="error">{errorText(sizeError)}</FormMessage>
                </>
              )}
            </Panel>
          </div>

          <FormMessage tone="error">{serverError}</FormMessage>
          <div className="flex justify-end gap-2">
            <Button asChild variant="outline" className="max-sm:flex-1">
              <Link to="/staff/catalog">{t('common.cancel')}</Link>
            </Button>
            <Button
              type="submit"
              loading={createVeg.isPending || updateVeg.isPending}
              className="max-sm:flex-1"
            >
              {t('common.save')}
            </Button>
          </div>
        </form>
      )}
    </PageShell>
  )
}
