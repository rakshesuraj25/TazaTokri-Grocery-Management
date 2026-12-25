import { useTranslation } from 'react-i18next'
import { History, SlidersHorizontal, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'
import { DataTable } from '@/components/DataTable'
import { CardGrid } from '@/components/layout/PageShell'
import { StockMeter } from '@/components/StockMeter'
import { VegetableImage } from '@/components/VegetableImage'
import { useVegetableName } from '@/hooks/useVegetableName'
import type { StaffCatalogItem } from '@/features/catalog/types'
import { PriceLine } from '@/features/catalog/components/PriceLine'
import type { QuickPriceTarget } from '@/features/catalog/components/QuickPriceDialog'
import { VisibilityStatusBlock } from '@/features/catalog/components/VisibilityStatusBadge'
import { deriveProductVisibility } from '@/features/catalog/visibility'
import { getLowStockThreshold, isLowStock, type LowStockThresholds } from '@/lib/businessRules'
import { translateUnit } from '@/lib/i18nFormatters'
import { dec } from '@/lib/money'
import { cn } from '@/lib/utils'

interface StockListViewProps {
  items: StaffCatalogItem[]
  view: 'cards' | 'table'
  isOwner: boolean
  thresholds?: Partial<LowStockThresholds>
  onToggleAvail: (id: string | number, value: boolean) => void
  onWastage: (item: StaffCatalogItem) => void
  onAdjust: (item: StaffCatalogItem) => void
  onMovements: (item: StaffCatalogItem) => void
  onQuickPrice?: (target: QuickPriceTarget) => void
}

export function StockListView({
  items,
  view,
  isOwner,
  thresholds,
  onToggleAvail,
  onWastage,
  onAdjust,
  onMovements,
  onQuickPrice,
}: StockListViewProps) {
  const { t } = useTranslation()
  const { name, subtitle } = useVegetableName()

  const rows = items.map((item) => {
    const isOut = dec(item.stock).lte(0)
    return {
      item,
      isOut,
      isLow: !isOut && isLowStock(item.stock, item.baseUnit, thresholds),
      meter: (
        <StockMeter
          quantity={item.stock}
          unitLabel={translateUnit(item.baseUnit, t)}
          lowThreshold={getLowStockThreshold(item.baseUnit, thresholds)}
        />
      ),
      price: (
        <PriceLine
          name={name(item)}
          price={item.pricePerUnit}
          unitLabel={translateUnit(item.baseUnit, t)}
          onEdit={
            isOwner && onQuickPrice
              ? () =>
                  onQuickPrice({
                    id: item.id,
                    name: name(item),
                    baseUnit: item.baseUnit,
                    currentPrice: item.pricePerUnit,
                  })
              : undefined
          }
        />
      ),
      status: (
        <VisibilityStatusBlock
          visibility={deriveProductVisibility({
            active: true,
            available: item.available,
            pricePerUnit: item.pricePerUnit,
            stock: item.stock,
          })}
        />
      ),
      availableSwitch: (
        <Switch
          checked={item.available}
          onCheckedChange={(v) => onToggleAvail(item.id, v)}
          aria-label={`${name(item)} ${t('staff.stock.availableToggle')}`}
        />
      ),
      history: (
        <Button
          variant="ghost"
          size="sm"
          className="px-2.5 pointer-coarse:h-11"
          title={t('staff.stock.movements')}
          aria-label={`${t('staff.stock.movements')}: ${name(item)}`}
          onClick={() => onMovements(item)}
        >
          <History aria-hidden />
        </Button>
      ),
    }
  })

  if (view === 'table') {
    return (
      <DataTable belowStickyBar aria-label={t('staff.stock.title')}>
        <thead>
          <tr>
            <th className="text-left">{t('staff.stock.vegetable')}</th>
            <th className="text-left">{t('staff.catalog.colPrice')}</th>
            <th className="text-left">{t('staff.stock.currentStock')}</th>
            <th className="text-left">{t('common.status')}</th>
            <th className="text-left">{t('staff.stock.availableToggle')}</th>
            <th className="text-right print:hidden">{t('common.actions')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ item, isOut, isLow, meter, price, status, availableSwitch, history }) => (
            <tr
              key={String(item.id)}
              className={cn(isOut && 'bg-tomato-light/40', isLow && 'bg-turmeric-light/40')}
            >
              <td className="min-w-48">
                <div className="flex items-center gap-2.5">
                  <VegetableImage
                    nameEn={item.nameEn}
                    imageUrl={item.imageUrl}
                    category={item.category}
                    alt={name(item)}
                    size="xs"
                  />
                  <div className="min-w-0">
                    <p className="font-semibold break-words">{name(item)}</p>
                    {subtitle(item) && (
                      <p className="text-muted-foreground text-xs break-words">{subtitle(item)}</p>
                    )}
                  </div>
                </div>
              </td>
              <td className="whitespace-nowrap">{price}</td>
              <td className="min-w-40">{meter}</td>
              <td className="min-w-44">{status}</td>
              <td>{availableSwitch}</td>
              <td className="text-right whitespace-nowrap print:hidden">
                <div className="inline-flex gap-1.5">
                  <Button variant="outline" size="sm" onClick={() => onWastage(item)}>
                    {t('staff.stock.recordWastage')}
                  </Button>
                  {isOwner && (
                    <Button variant="outline" size="sm" onClick={() => onAdjust(item)}>
                      {t('staff.stock.adjustStock')}
                    </Button>
                  )}
                  {history}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </DataTable>
    )
  }

  return (
    <CardGrid min="19.5rem">
      {rows.map(({ item, isOut, isLow, meter, price, status, availableSwitch, history }) => (
        <Card
          key={String(item.id)}
          className={cn(
            'hover:border-primary/40 flex flex-col gap-3 p-3.5 transition-colors',
            isOut && 'border-tomato/40 bg-tomato-light/30',
            isLow && 'border-turmeric/60 bg-turmeric-light/30',
          )}
        >
          <div className="flex items-start gap-3">
            <VegetableImage
              nameEn={item.nameEn}
              imageUrl={item.imageUrl}
              category={item.category}
              alt={name(item)}
              size="md"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-1">
                <h2 className="font-display line-clamp-2 min-w-0 text-base leading-snug font-bold break-words">
                  {name(item)}
                </h2>
                <span className="text-muted-foreground -mt-1.5 -mr-2 print:hidden">{history}</span>
              </div>
              {subtitle(item) && (
                <p className="text-muted-foreground line-clamp-1 text-xs break-words">
                  {subtitle(item)}
                </p>
              )}
              {price}
            </div>
          </div>

          {meter}

          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
            <label className="flex items-center gap-2 text-xs font-medium whitespace-nowrap print:hidden pointer-coarse:min-h-11">
              {availableSwitch}
              {t('staff.stock.availableToggle')}
            </label>
            {status}
          </div>

          <div className="border-border/70 mt-auto flex flex-wrap items-center gap-1.5 border-t pt-3 print:hidden">
            <Button
              variant="outline"
              size="sm"
              className="px-2.5 pointer-coarse:h-11"
              onClick={() => onWastage(item)}
            >
              <Trash2 aria-hidden />
              {t('staff.stock.recordWastage')}
            </Button>
            {isOwner && (
              <Button
                variant="outline"
                size="sm"
                className="px-2.5 pointer-coarse:h-11"
                onClick={() => onAdjust(item)}
              >
                <SlidersHorizontal aria-hidden />
                {t('staff.stock.adjustStock')}
              </Button>
            )}
          </div>
        </Card>
      ))}
    </CardGrid>
  )
}
