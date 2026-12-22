import { memo, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { AlertTriangle, Plus } from 'lucide-react'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { useVegetableName } from '@/hooks/useVegetableName'
import { isLowStock } from '@/lib/businessRules'
import { formatQtyWithUnit, translatePackLabel, translateUnit } from '@/lib/i18nFormatters'
import { dec } from '@/lib/money'
import type { StaffCatalogItem } from '@/features/catalog/types'
import { canSellItem } from '../quickSaleHelpers'

interface QuickSaleRowProps {
  item: StaffCatalogItem
  inBillQty?: string
  highlighted?: boolean
  recent?: boolean
  onAddQty: (item: StaffCatalogItem, baseQty: string) => void
}

/** One compact row per vegetable: name, price, stock, and the pack buttons. For fast billing. */
export const QuickSaleRow = memo(function QuickSaleRow({
  item,
  inBillQty,
  highlighted,
  recent,
  onAddQty,
}: QuickSaleRowProps) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const canSell = canSellItem(item)
  const hasStock = dec(item.stock).gt(0)
  const low = isLowStock(item.stock, item.baseUnit)
  const hasPrice = item.pricePerUnit !== null && dec(item.pricePerUnit).gt(0)
  const isInBill = Boolean(inBillQty && dec(inBillQty).gt(0))
  const options = useMemo(
    () => [...item.options].sort((a, b) => dec(a.quantityInBaseUnit).cmp(dec(b.quantityInBaseUnit))),
    [item.options],
  )

  return (
    <li
      data-testid={`quick-sale-row-${item.id}`}
      aria-disabled={!canSell}
      className={`bg-card flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md border px-3 py-2 ${
        isInBill ? 'border-primary bg-primary/[0.04]' : ''
      } ${highlighted ? 'ring-primary/60 ring-2' : ''} ${!hasStock ? 'opacity-60' : ''}`}
    >
      <div className="min-w-0 flex-1 basis-40">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-sm font-semibold">{name(item)}</span>
          {recent && (
            <span className="text-muted-foreground shrink-0 text-[11px]">
              · {t('staff.sale.recentTag')}
            </span>
          )}
        </div>
        <div className="text-muted-foreground flex flex-wrap items-center gap-x-2 text-xs">
          {hasPrice ? (
            <span className="text-primary font-semibold">
              <MoneyDisplay value={item.pricePerUnit!} /> / {translateUnit(item.baseUnit, t)}
            </span>
          ) : (
            <span className="text-warning font-medium">{t('staff.sale.noPriceBadge')}</span>
          )}
          {hasStock ? (
            <span className={low ? 'text-warning inline-flex items-center gap-0.5 font-semibold' : ''}>
              {low && <AlertTriangle className="size-3" aria-hidden />}
              {low ? `${t('staff.sale.lowStock')}: ` : ''}
              {formatQtyWithUnit(item.stock, item.baseUnit, t)}
            </span>
          ) : (
            <span className="text-destructive font-semibold">{t('staff.sale.outOfStockBadge')}</span>
          )}
          {isInBill && (
            <span className="text-primary font-bold">
              +{formatQtyWithUnit(inBillQty!, item.baseUnit, t)}
            </span>
          )}
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {options.map((opt) => (
          <button
            key={String(opt.unitId)}
            type="button"
            disabled={!canSell}
            onClick={() => onAddQty(item, String(opt.quantityInBaseUnit))}
            className="border-border bg-secondary text-secondary-foreground hover:bg-primary hover:text-primary-foreground hover:border-primary inline-flex min-h-11 min-w-16 items-center justify-center gap-1 rounded-md border px-2.5 text-xs font-bold whitespace-nowrap transition-colors disabled:pointer-events-none disabled:opacity-40 sm:text-sm"
          >
            <Plus className="size-3.5 shrink-0" aria-hidden />
            {translatePackLabel(opt.label, t)}
          </button>
        ))}
      </div>
    </li>
  )
})
