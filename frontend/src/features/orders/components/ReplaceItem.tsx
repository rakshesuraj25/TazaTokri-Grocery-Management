import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowRightLeft, Phone, Undo2 } from 'lucide-react'
import { toast } from 'sonner'
import { FormMessage } from '@/components/FormMessage'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useStaffCatalog } from '@/features/catalog/hooks'
import { useVegetableName } from '@/hooks/useVegetableName'
import { toApiError } from '@/lib/api'
import { formatQtyWithUnit, translateUnit } from '@/lib/i18nFormatters'
import { dec, isValidDecimal, toApiQty } from '@/lib/money'
import { useReplaceItem, useUndoReplaceItem } from '../hooks'
import { replacementOf } from '../replacements'
import type { OrderItemResponse, OrderResponse } from '../types'

/** What the customer chose for missing vegetables, above the packing list. */
export function IfUnavailableNote({ order }: { order: OrderResponse }) {
  const { t } = useTranslation()
  if (!order.ifUnavailable) return null
  const Icon = order.ifUnavailable === 'CALL' ? Phone : ArrowRightLeft
  return (
    <p className="bg-secondary/60 flex items-start gap-2 rounded-lg px-3 py-2 text-sm">
      <Icon className="text-primary mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{t(`ifUnavailable.staff.${order.ifUnavailable}`)}</span>
    </p>
  )
}

/** "In place of Tomato", under an item that was packed instead of another. */
export function InPlaceOf({ order, item }: { order: OrderResponse; item: OrderItemResponse }) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  if (item.replacesVegetableId == null) return null
  const missing = order.items.find(
    (i) => String(i.vegetableId) === String(item.replacesVegetableId),
  )
  if (!missing) return null
  return (
    <p className="text-muted-foreground basis-full text-xs">
      {t('ifUnavailable.inPlaceOf', { name: name({ nameEn: missing.vegetableName }) })}
    </p>
  )
}

/** Swap one item for a similar one, when the customer allowed it. Shown under the item while packing. */
export function ReplaceItem({
  order,
  item,
  onChanged,
}: {
  order: OrderResponse
  item: OrderItemResponse
  onChanged: (order: OrderResponse) => void
}) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const [open, setOpen] = useState(false)
  const undo = useUndoReplaceItem()
  const allowed = order.ifUnavailable === 'REPLACE' || order.ifUnavailable === 'CALL'
  const replacement = replacementOf(order, item)

  if (item.replacesVegetableId != null) return <InPlaceOf order={order} item={item} />
  if (replacement) {
    return (
      <div className="flex basis-full flex-wrap items-center justify-between gap-2">
        <p className="text-sm">
          {t('ifUnavailable.replacedBy', {
            name: name({ nameEn: replacement.vegetableName }),
            qty: formatQtyWithUnit(replacement.quantity, replacement.baseUnit, t),
          })}
        </p>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="pointer-coarse:h-11"
          loading={undo.isPending}
          onClick={() =>
            undo.mutate(
              { id: order.id, missingId: item.vegetableId },
              { onSuccess: onChanged, onError: (err) => toast.error(toApiError(err).message) },
            )
          }
        >
          <Undo2 aria-hidden />
          {t('ifUnavailable.undo')}
        </Button>
      </div>
    )
  }
  if (!allowed || order.status !== 'CONFIRMED') return null
  if (!open) {
    return (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="text-primary pointer-coarse:h-11"
        onClick={() => setOpen(true)}
      >
        <ArrowRightLeft aria-hidden />
        {t('ifUnavailable.replaceBtn')}
      </Button>
    )
  }
  return (
    <ReplaceForm order={order} item={item} onClose={() => setOpen(false)} onChanged={onChanged} />
  )
}

function ReplaceForm({
  order,
  item,
  onClose,
  onChanged,
}: {
  order: OrderResponse
  item: OrderItemResponse
  onClose: () => void
  onChanged: (order: OrderResponse) => void
}) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const catalog = useStaffCatalog()
  const replace = useReplaceItem()
  const [chosen, setChosen] = useState('')
  const [qty, setQty] = useState(String(Number(item.quantity)))
  const [error, setError] = useState<string | null>(null)

  const inOrder = new Set(order.items.map((i) => String(i.vegetableId)))
  const options = useMemo(
    () =>
      (catalog.data ?? [])
        .filter((v) => v.pricePerUnit != null && dec(v.stock ?? 0).gt(0))
        // The same unit first: a bunch for a bunch.
        .sort(
          (a, b) =>
            Number(b.baseUnit === item.baseUnit) - Number(a.baseUnit === item.baseUnit) ||
            a.nameEn.localeCompare(b.nameEn),
        ),
    [catalog.data, item.baseUnit],
  )
  const unit = options.find((v) => String(v.id) === chosen)?.baseUnit
  const valid = Boolean(chosen) && isValidDecimal(qty, 3) && dec(qty).gt(0)

  const handleSave = () => {
    setError(null)
    replace.mutate(
      { id: order.id, missingId: item.vegetableId, vegetableId: chosen, quantity: toApiQty(qty) },
      {
        onSuccess: (updated) => {
          onClose()
          onChanged(updated)
        },
        onError: (err) => setError(toApiError(err).message),
      },
    )
  }

  return (
    <div className="bg-secondary/40 basis-full space-y-2 rounded-lg p-3">
      <div className="flex flex-wrap items-center gap-2">
        <select
          value={chosen}
          onChange={(e) => setChosen(e.target.value)}
          aria-label={t('ifUnavailable.chooseVegetable')}
          className="border-input bg-card h-11 w-full min-w-0 flex-1 basis-44 rounded-lg border px-3 text-base sm:text-sm"
        >
          <option value="">{t('ifUnavailable.chooseVegetable')}</option>
          {options
            .filter((v) => !inOrder.has(String(v.id)))
            .map((v) => (
              <option key={v.id} value={String(v.id)}>
                {name(v)} · {formatQtyWithUnit(v.stock ?? 0, v.baseUnit, t)}
              </option>
            ))}
        </select>
        <Input
          type="number"
          inputMode="decimal"
          min="0"
          step="any"
          value={qty}
          onChange={(e) => setQty(e.target.value)}
          aria-label={t('ifUnavailable.quantity')}
          className="money-num w-24 text-right"
        />
        <span className="text-muted-foreground w-10 text-sm">{unit && translateUnit(unit, t)}</span>
      </div>
      <p className="text-muted-foreground text-xs">{t('ifUnavailable.priceNote')}</p>
      <FormMessage tone="error">{error}</FormMessage>
      <div className="flex gap-2">
        <Button
          type="button"
          size="sm"
          className="pointer-coarse:h-11"
          disabled={!valid}
          loading={replace.isPending}
          onClick={handleSave}
        >
          {t('ifUnavailable.replaceBtn')}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="pointer-coarse:h-11"
          onClick={onClose}
        >
          {t('common.cancel')}
        </Button>
      </div>
    </div>
  )
}
