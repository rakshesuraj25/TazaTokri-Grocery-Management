import { Fragment } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Pencil } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'
import { CardGrid } from '@/components/layout/PageShell'
import { StockMeter } from '@/components/StockMeter'
import { VegetableImage } from '@/components/VegetableImage'
import { useVegetableName } from '@/hooks/useVegetableName'
import { getLowStockThreshold } from '@/lib/businessRules'
import { getCategoryTheme } from '@/lib/categoryTheme'
import { translateCategory, translatePackLabel, translateUnit } from '@/lib/i18nFormatters'
import { dec } from '@/lib/money'
import { cn } from '@/lib/utils'
import type { StaffCatalogItem, VegetableResponse } from '../types'
import { deriveProductVisibility } from '../visibility'
import { PriceLine } from './PriceLine'
import { VisibilityStatusBlock } from './VisibilityStatusBadge'
import type { QuickPriceTarget } from './QuickPriceDialog'

interface CatalogCardsGridProps {
  items: VegetableResponse[]
  staffByVegId: Map<string, StaffCatalogItem>
  isOwner: boolean
  onToggleAvail: (id: string | number, value: boolean) => void
  onToggleActive: (id: string | number, value: boolean) => void
  onQuickPrice?: (target: QuickPriceTarget) => void
}

export function CatalogCardsGrid({
  items,
  staffByVegId,
  isOwner,
  onToggleAvail,
  onToggleActive,
  onQuickPrice,
}: CatalogCardsGridProps) {
  const { t } = useTranslation()
  const { name, subtitle } = useVegetableName()

  return (
    <CardGrid min="18.5rem">
      {items.map((veg) => {
        const staffItem = staffByVegId.get(String(veg.id))
        const pricePerUnit = staffItem?.pricePerUnit ?? null
        const stock = staffItem?.stock ?? '0'
        const unitLabel = translateUnit(veg.baseUnit, t)
        const packs = [...veg.units].sort((a, b) =>
          dec(a.quantityInBaseUnit).cmp(dec(b.quantityInBaseUnit)),
        )
        const visibility = deriveProductVisibility({
          active: veg.active,
          available: veg.available,
          pricePerUnit,
          stock,
        })

        return (
          // The five rows of a card share their height with the cards beside it, so prices, stock bars and
          // switches stand on one line across the page however long a name is.
          <Card
            key={veg.id}
            className="row-span-5 grid grid-rows-subgrid gap-y-2.5 p-3.5 transition-colors"
          >
            <div className="flex items-start gap-3">
              <VegetableImage
                nameEn={veg.nameEn}
                nameMr={veg.nameMr}
                nameHi={veg.nameHi}
                imageUrl={veg.imageUrl ?? staffItem?.imageUrl}
                category={veg.categoryName}
                alt={name(veg)}
                size="lg"
                className="!size-20 rounded-xl"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-1">
                  <h2 className="font-display line-clamp-2 min-w-0 text-base leading-snug font-bold break-words">
                    {name(veg)}
                  </h2>
                  <Button
                    asChild
                    variant="ghost"
                    size="icon"
                    className="text-muted-foreground -mt-2 -mr-2 size-9 shrink-0 pointer-coarse:size-11"
                  >
                    <Link
                      to={`/staff/catalog/${veg.id}`}
                      aria-label={`${t('common.edit')} ${veg.nameEn}`}
                    >
                      <Pencil aria-hidden />
                    </Link>
                  </Button>
                </div>
                {subtitle(veg) && (
                  <p className="text-muted-foreground line-clamp-1 text-xs break-words">
                    {subtitle(veg)}
                  </p>
                )}
                <p className="text-muted-foreground mt-1 flex items-center gap-1.5 text-xs">
                  <span
                    aria-hidden
                    className={cn(
                      'size-2 shrink-0 rounded-full',
                      getCategoryTheme(veg.categoryName).barClass,
                    )}
                  />
                  {translateCategory(veg.categoryName, t)}
                </p>
              </div>
            </div>

            <div className="bg-surface-subtle flex flex-wrap items-center justify-between gap-x-3 rounded-lg px-2.5 py-1.5">
              <PriceLine
                name={name(veg)}
                price={pricePerUnit}
                unitLabel={unitLabel}
                onEdit={
                  isOwner && onQuickPrice
                    ? () =>
                        onQuickPrice({
                          id: veg.id,
                          name: name(veg),
                          baseUnit: veg.baseUnit,
                          currentPrice: pricePerUnit,
                        })
                    : undefined
                }
              />
              <p className="text-muted-foreground text-xs">
                {packs.map((pack, i) => (
                  <Fragment key={pack.id}>
                    {i > 0 && ' · '}
                    <span
                      className={pack.defaultOption ? 'text-foreground font-semibold' : undefined}
                    >
                      {translatePackLabel(pack.label, t)}
                    </span>
                  </Fragment>
                ))}
              </p>
            </div>

            <StockMeter
              quantity={stock}
              unitLabel={unitLabel}
              lowThreshold={getLowStockThreshold(veg.baseUnit)}
            />

            <VisibilityStatusBlock visibility={visibility} />

            <div className="border-border/70 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t pt-3 text-xs">
              <label className="flex items-center gap-2 font-medium pointer-coarse:min-h-11">
                <Switch
                  checked={veg.available}
                  onCheckedChange={(v) => onToggleAvail(veg.id, v)}
                  aria-label={`${veg.nameEn} ${t('staff.catalog.availableToggle')}`}
                />
                {t('staff.catalog.availableToggle')}
              </label>
              {isOwner && (
                <label className="flex items-center gap-2 font-medium pointer-coarse:min-h-11">
                  <Switch
                    checked={veg.active}
                    onCheckedChange={(v) => onToggleActive(veg.id, v)}
                    aria-label={`${veg.nameEn} ${t('staff.catalog.activeToggle')}`}
                  />
                  {t('staff.catalog.activeToggle')}
                </label>
              )}
            </div>
          </Card>
        )
      })}
    </CardGrid>
  )
}
