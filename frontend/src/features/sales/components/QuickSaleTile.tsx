import { memo, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { AlertTriangle, Plus } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { VegetableImage } from '@/components/VegetableImage'
import { useAuthStore } from '@/features/auth/store'
import { useVegetableName } from '@/hooks/useVegetableName'
import { isLowStock } from '@/lib/businessRules'
import { formatQtyWithUnit, translatePackLabel, translateUnit } from '@/lib/i18nFormatters'
import { dec } from '@/lib/money'
import { cn } from '@/lib/utils'
import type { StaffCatalogItem } from '@/features/catalog/types'
import { canSellItem } from '../quickSaleHelpers'

interface QuickSaleTileProps {
  item: StaffCatalogItem
  inBillQty?: string
  onAddQty: (item: StaffCatalogItem, baseQty: string) => void
}

export const QuickSaleTile = memo(function QuickSaleTile({
  item,
  inBillQty,
  onAddQty,
}: QuickSaleTileProps) {
  const { t } = useTranslation()
  const { name, subtitle } = useVegetableName()
  const [bump, setBump] = useState(false)
  const [lastTappedUnitId, setLastTappedUnitId] = useState<string | number | null>(null)

  const hasPrice = item.pricePerUnit !== null && dec(item.pricePerUnit).gt(0)
  const hasStock = dec(item.stock).gt(0)
  const canSell = canSellItem(item)
  const isInBill = Boolean(inBillQty && dec(inBillQty).gt(0))
  const lowStock = isLowStock(item.stock, item.baseUnit)
  const sortedOptions = useMemo(
    () =>
      [...item.options].sort((a, b) => dec(a.quantityInBaseUnit).cmp(dec(b.quantityInBaseUnit))),
    [item.options],
  )

  const defaultOpt = sortedOptions.find((o) => o.defaultOption) ?? sortedOptions[0]
  const activeUnitId = isInBill ? (lastTappedUnitId ?? defaultOpt?.unitId ?? null) : null

  const triggerAdd = (qty: string, unitId?: string | number) => {
    if (!canSell) return
    if (unitId !== undefined) setLastTappedUnitId(unitId)
    setBump(true)
    setTimeout(() => setBump(false), 240)
    onAddQty(item, qty)
  }

  const addDefault = () => {
    if (defaultOpt) triggerAdd(String(defaultOpt.quantityInBaseUnit), defaultOpt.unitId)
  }

  return (
    <Card
      data-testid={`quick-sale-card-${item.id}`}
      aria-disabled={!canSell}
      className={cn(
        '@container flex h-full flex-col gap-2.5 p-2.5 transition-[border-color,box-shadow] duration-200',
        isInBill
          ? 'border-primary bg-sage/40 ring-primary ring-1'
          : canSell && 'hover:border-primary/50',
        !hasStock ? 'bg-surface-subtle/60 opacity-60' : !canSell && 'opacity-75',
      )}
    >
      {/* Tapping the photo or the name adds the usual size. */}
      <div
        onClick={addDefault}
        className={cn('flex flex-1 items-start gap-2.5', canSell && defaultOpt && 'cursor-pointer')}
      >
        <div className="relative shrink-0">
          <VegetableImage
            nameEn={item.nameEn}
            imageUrl={item.imageUrl}
            category={item.category}
            alt={name(item)}
            size="lg"
            className={cn('!size-16 rounded-xl @[17rem]:!size-20', bump && 'animate-bump')}
          />
          {/* On the photo, so adding the first item never moves the cards below. */}
          {isInBill && (
            <span
              data-testid="in-bill-badge"
              className="money-num bg-primary text-primary-foreground absolute inset-x-0 bottom-0 rounded-b-xl px-1 py-0.5 text-center text-[11px] leading-tight font-bold"
            >
              +{formatQtyWithUnit(inBillQty!, item.baseUnit, t)}
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <h3 className="font-display text-foreground line-clamp-3 text-[15px] leading-snug font-bold break-words">
            {name(item)}
          </h3>
          {subtitle(item) && (
            <p className="text-muted-foreground line-clamp-2 text-xs leading-tight break-words">
              {subtitle(item)}
            </p>
          )}
          {hasPrice ? (
            <p className="font-display text-primary mt-1 text-base leading-tight font-extrabold">
              <MoneyDisplay value={item.pricePerUnit!} />{' '}
              <span className="text-muted-foreground text-xs font-medium">
                / {translateUnit(item.baseUnit, t)}
              </span>
            </p>
          ) : (
            <p className="mt-1 flex flex-wrap items-center gap-1.5">
              <Badge variant="warning">{t('staff.sale.noPriceBadge')}</Badge>
              <SetPriceLink />
            </p>
          )}
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs">
            {hasStock ? (
              <span
                className={cn(
                  'inline-flex items-center gap-1',
                  lowStock ? 'text-warning font-semibold' : 'text-muted-foreground',
                )}
              >
                {lowStock && (
                  <AlertTriangle className="size-3" aria-label={t('staff.sale.lowStock')} />
                )}
                {formatQtyWithUnit(item.stock, item.baseUnit, t)}
              </span>
            ) : (
              <span className="text-tomato font-semibold">{t('staff.sale.outOfStockBadge')}</span>
            )}
            {!item.available && hasStock && (
              <span className="text-muted-foreground font-semibold">
                {t('staff.sale.unavailable')}
              </span>
            )}
          </p>
        </div>
      </div>

      {/* One tap per size; every button is at least 44 px high. */}
      <div className="flex flex-wrap gap-1.5">
        {sortedOptions.map((opt) => {
          const isSelected = activeUnitId !== null && String(activeUnitId) === String(opt.unitId)
          return (
            <button
              key={String(opt.unitId)}
              type="button"
              disabled={!canSell}
              onClick={() => triggerAdd(String(opt.quantityInBaseUnit), opt.unitId)}
              aria-pressed={isSelected}
              className={cn(
                'inline-flex min-h-11 min-w-14 flex-1 items-center justify-center gap-1 rounded-lg border px-1.5 text-xs font-bold whitespace-nowrap transition-colors disabled:pointer-events-none disabled:opacity-40 @[15rem]:text-[13px] @[17rem]:px-2.5 @[17rem]:text-sm',
                isSelected
                  ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                  : 'border-border bg-secondary text-secondary-foreground hover:bg-primary hover:text-primary-foreground hover:border-primary',
              )}
            >
              <Plus className="hidden size-3.5 shrink-0 @[18rem]:block" aria-hidden />
              {translatePackLabel(opt.label, t)}
            </button>
          )
        })}
      </div>
    </Card>
  )
})

/** Only the owner sets prices: staff would only see "not allowed". */
function SetPriceLink() {
  const { t } = useTranslation()
  const isOwner = useAuthStore((s) => Boolean(s.user?.roles.includes('OWNER')))
  if (!isOwner) return null
  return (
    <Link
      to="/staff/pricing"
      onClick={(event) => event.stopPropagation()}
      className="text-primary tap-area text-xs font-semibold hover:underline"
    >
      {t('staff.sale.setPriceLink')}
    </Link>
  )
}
