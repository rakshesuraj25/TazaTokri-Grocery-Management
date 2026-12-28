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
    <CardGrid min="15.5rem" className="sm:gap-4">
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
          // Phone: the photo beside the words. Wider: like a page of a printed catalog, with the photo on top. There the
          // five rows of a card share their height with the cards beside it, so prices, stock bars and switches stand
          // on one line across the page however long a name is.
          <Card
            key={veg.id}
            className="hover:border-gold/70 group grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-3 gap-y-2.5 overflow-hidden p-3 transition-colors sm:row-span-5 sm:grid-cols-1 sm:grid-rows-subgrid sm:p-0 sm:pb-3.5"
          >
            <div className="relative self-start max-sm:row-span-2 sm:self-auto">
              <VegetableImage
                nameEn={veg.nameEn}
                nameMr={veg.nameMr}
                nameHi={veg.nameHi}
                imageUrl={veg.imageUrl ?? staffItem?.imageUrl}
                category={veg.categoryName}
                alt={name(veg)}
                size="card"
                className="sm:!aspect-[4/3] sm:!rounded-none sm:!border-0"
              />
              <span
                aria-hidden
                className="ring-gold/45 pointer-events-none absolute inset-1.5 rounded-lg ring-1 ring-inset max-sm:hidden"
              />
              <p className="bg-card/95 text-foreground absolute bottom-3 left-0 flex items-center gap-1.5 rounded-r-full py-1 pr-3 pl-2.5 text-xs font-semibold shadow-sm max-sm:hidden">
                <CategoryDot category={veg.categoryName} />
                {translateCategory(veg.categoryName, t)}
              </p>
            </div>

            <div className="flex min-w-0 items-start justify-between gap-1 sm:px-3">
              <div className="min-w-0">
                <h2 className="font-organic line-clamp-2 text-lg leading-tight font-semibold break-words">
                  {name(veg)}
                </h2>
                {subtitle(veg) && (
                  <p className="text-muted-foreground line-clamp-1 text-xs break-words">
                    {subtitle(veg)}
                  </p>
                )}
                <p className="text-muted-foreground mt-1 flex items-center gap-1.5 text-xs sm:hidden">
                  <CategoryDot category={veg.categoryName} />
                  {translateCategory(veg.categoryName, t)}
                </p>
              </div>
              <Button
                asChild
                variant="ghost"
                size="icon"
                className="text-muted-foreground -mt-1.5 -mr-2 size-9 shrink-0 pointer-coarse:size-11"
              >
                <Link
                  to={`/staff/catalog/${veg.id}`}
                  aria-label={`${t('common.edit')} ${veg.nameEn}`}
                >
                  <Pencil aria-hidden />
                </Link>
              </Button>
            </div>

            <div className="border-gold/40 flex flex-wrap items-center justify-between gap-x-3 border-y border-dashed py-1.5 max-sm:self-end sm:mx-3">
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

            <div className="space-y-2.5 max-sm:col-span-2 sm:px-3">
              <StockMeter
                quantity={stock}
                unitLabel={unitLabel}
                lowThreshold={getLowStockThreshold(veg.baseUnit)}
              />
              <VisibilityStatusBlock visibility={visibility} />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-2 text-xs max-sm:col-span-2 sm:px-3">
              <label className="flex items-center gap-1.5 font-medium pointer-coarse:min-h-11">
                <Switch
                  checked={veg.available}
                  onCheckedChange={(v) => onToggleAvail(veg.id, v)}
                  aria-label={`${veg.nameEn} ${t('staff.catalog.availableToggle')}`}
                />
                {t('staff.catalog.availableToggle')}
              </label>
              {isOwner && (
                <label className="flex items-center gap-1.5 font-medium pointer-coarse:min-h-11">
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

function CategoryDot({ category }: { category: string }) {
  return (
    <span
      aria-hidden
      className={cn('size-2 shrink-0 rounded-full', getCategoryTheme(category).barClass)}
    />
  )
}
