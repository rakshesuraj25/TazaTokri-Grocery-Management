import { useMemo, useState, type FormEvent } from 'react'
import { Plus, Trash2 } from 'lucide-react'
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
import { useStaffCatalog } from '@/features/catalog/hooks'
import type { StaffCatalogItem } from '@/features/catalog/types'
import { useVegetableName } from '@/hooks/useVegetableName'
import { toApiError } from '@/lib/api'
import { translateUnit } from '@/lib/i18nFormatters'
import { dec, formatMoney, mulMoney, sumMoney, toApiMoney, toApiQty } from '@/lib/money'
import { useCreateCombo, useUpdateCombo } from '../hooks'
import type { ComboDto } from '../types'

interface DraftRow {
  vegetableId: string
  unitLabel: string
  quantityInBaseUnit: string
}

/** A new line for this vegetable, filled in with its main selling size. */
function rowFor(vegetable: StaffCatalogItem): DraftRow {
  const size = vegetable.options.find((o) => o.defaultOption) ?? vegetable.options[0]
  return {
    vegetableId: String(vegetable.id),
    unitLabel: size?.label ?? '1kg',
    quantityInBaseUnit: String(size?.quantityInBaseUnit ?? '1.000'),
  }
}

/** Makes a new combo pack, or changes `combo`. */
export function ComboFormDialog({
  combo,
  onClose,
}: {
  combo: ComboDto | null
  onClose: () => void
}) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const catalog = useStaffCatalog()
  const createCombo = useCreateCombo()
  const updateCombo = useUpdateCombo()

  const vegetables = useMemo(() => catalog.data ?? [], [catalog.data])
  const vegById = useMemo(() => new Map(vegetables.map((v) => [String(v.id), v])), [vegetables])

  const [nameEn, setNameEn] = useState(combo?.nameEn ?? '')
  const [nameMr, setNameMr] = useState(combo?.nameMr ?? '')
  const [nameHi, setNameHi] = useState(combo?.nameHi ?? '')
  const [descriptionEn, setDescriptionEn] = useState(combo?.descriptionEn ?? '')
  const [sellingPrice, setSellingPrice] = useState(combo ? String(combo.sellingPrice) : '')
  const [draft, setDraft] = useState<DraftRow[] | null>(
    () =>
      combo?.items.map((item) => ({
        vegetableId: String(item.vegetableId),
        unitLabel: item.unitLabel,
        quantityInBaseUnit: String(item.quantityInBaseUnit),
      })) ?? null,
  )
  // A new combo starts with the first two vegetables, as soon as the list has loaded.
  const rows = draft ?? vegetables.slice(0, 2).map(rowFor)
  const [formError, setFormError] = useState<string | null>(null)

  const separately = sumMoney(
    rows.map((r) => {
      const v = vegById.get(r.vegetableId)
      return v && v.pricePerUnit !== null && r.quantityInBaseUnit
        ? mulMoney(v.pricePerUnit, r.quantityInBaseUnit)
        : 0
    }),
  )

  const changeRow = (index: number, change: Partial<DraftRow>) =>
    setDraft(rows.map((row, i) => (i === index ? { ...row, ...change } : row)))

  const addRow = () => {
    const used = new Set(rows.map((r) => r.vegetableId))
    const next = vegetables.find((v) => !used.has(String(v.id))) ?? vegetables[0]
    if (next) setDraft([...rows, rowFor(next)])
  }

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    setFormError(null)
    if (!nameEn.trim()) {
      setFormError(t('combos.nameRequired'))
      return
    }
    if (rows.length < 2) {
      setFormError(t('combos.minTwoItems'))
      return
    }
    if (dec(sellingPrice).lte(0)) {
      setFormError(t('combos.invalidPrice'))
      return
    }

    const body = {
      nameEn: nameEn.trim(),
      nameMr: nameMr.trim() || undefined,
      nameHi: nameHi.trim() || undefined,
      descriptionEn: descriptionEn.trim() || undefined,
      imageUrl: combo?.imageUrl?.trim() || undefined,
      sellingPrice: toApiMoney(sellingPrice),
      available: combo?.available ?? true,
      items: rows.map((r) => ({
        vegetableId: Number(r.vegetableId),
        unitLabel: r.unitLabel.trim() || '1 unit',
        quantityInBaseUnit: toApiQty(r.quantityInBaseUnit),
      })),
    }
    try {
      if (combo) await updateCombo.mutateAsync({ id: combo.id, body })
      else await createCombo.mutateAsync(body)
      toast.success(t('combos.savedSuccess'))
      onClose()
    } catch (err) {
      setFormError(toApiError(err).message)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-2xl" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{combo ? t('combos.editCombo') : t('combos.createCombo')}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSave} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field id="combo-name-en" label={t('staff.catalog.nameEn')}>
              <Input
                id="combo-name-en"
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
                placeholder={t('combos.nameExample')}
              />
            </Field>
            <Field id="combo-name-mr" label={t('staff.catalog.nameMr')}>
              <Input
                id="combo-name-mr"
                value={nameMr}
                onChange={(e) => setNameMr(e.target.value)}
                placeholder="दैनंदिन स्वयंपाक कॉम्बो"
              />
            </Field>
            <Field id="combo-name-hi" label={t('staff.catalog.nameHi')}>
              <Input
                id="combo-name-hi"
                value={nameHi}
                onChange={(e) => setNameHi(e.target.value)}
                placeholder="दैनिक रसोई कॉम्बो"
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <Field id="combo-desc-en" label={t('combos.description')}>
              <Input
                id="combo-desc-en"
                value={descriptionEn}
                onChange={(e) => setDescriptionEn(e.target.value)}
                placeholder={t('staff.combos.descPlaceholder')}
              />
            </Field>
            <Field
              id="combo-price"
              label={t('combos.sellingPriceLabel')}
              hint={
                separately.gt(0)
                  ? t('combos.separately', { amount: formatMoney(separately) })
                  : undefined
              }
            >
              <Input
                id="combo-price"
                type="number"
                inputMode="decimal"
                step="1"
                min="1"
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
              />
            </Field>
          </div>

          <fieldset className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <legend className="float-left text-sm font-semibold">
                {t('combos.includedVegetables')}
              </legend>
              <Button type="button" variant="outline" size="sm" onClick={addRow}>
                <Plus aria-hidden />
                {t('staff.purchase.addItem')}
              </Button>
            </div>
            <ul className="space-y-2">
              {rows.map((row, idx) => {
                const picked = vegById.get(row.vegetableId)
                return (
                  <li
                    key={idx}
                    className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-2 rounded-lg border p-2 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_auto]"
                  >
                    <select
                      aria-label={t('combos.rowVegetable', { number: idx + 1 })}
                      value={row.vegetableId}
                      onChange={(e) => {
                        const next = vegById.get(e.target.value)
                        if (next) changeRow(idx, rowFor(next))
                      }}
                      className={`${SELECT_CLASS} col-span-3 sm:col-span-1`}
                    >
                      {vegetables.map((v) => (
                        <option key={String(v.id)} value={String(v.id)}>
                          {name(v)}
                        </option>
                      ))}
                    </select>
                    <Input
                      value={row.unitLabel}
                      onChange={(e) => changeRow(idx, { unitLabel: e.target.value })}
                      aria-label={t('combos.rowSize', { number: idx + 1 })}
                      title={t('combos.rowSize', { number: idx + 1 })}
                    />
                    <div className="relative">
                      <Input
                        type="number"
                        inputMode="decimal"
                        step="0.05"
                        min="0.05"
                        value={row.quantityInBaseUnit}
                        onChange={(e) => changeRow(idx, { quantityInBaseUnit: e.target.value })}
                        aria-label={t('combos.rowAmount', { number: idx + 1 })}
                        title={t('combos.rowAmount', { number: idx + 1 })}
                        className="pr-14"
                      />
                      {picked && (
                        <span className="text-muted-foreground pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs">
                          {translateUnit(picked.baseUnit, t)}
                        </span>
                      )}
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={rows.length <= 2}
                      onClick={() => setDraft(rows.filter((_, i) => i !== idx))}
                      aria-label={t('common.delete')}
                    >
                      <Trash2 aria-hidden />
                    </Button>
                  </li>
                )
              })}
            </ul>
          </fieldset>

          <FormMessage tone="error">{formError}</FormMessage>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" loading={createCombo.isPending || updateCombo.isPending}>
              {t('common.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
