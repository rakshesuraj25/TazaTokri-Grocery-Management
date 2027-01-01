import { Fragment } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { PackagePlus, Pencil } from 'lucide-react'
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
import { VisibilityBadge, VisibilityStatusBlock } from './VisibilityStatusBadge'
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
            {/* The pencil beside the name does the same and is what a keyboard reaches. */}
            <Link
              to={`/staff/catalog/${veg.id}`}
              tabIndex={-1}
              aria-hidden
              className="relative block self-start overflow-hidden max-sm:row-span-2 max-sm:rounded-lg sm:self-auto"
            >
              <VegetableImage
                nameEn={veg.nameEn}
                nameMr={veg.nameMr}
                nameHi={veg.nameHi}
                imageUrl={veg.imageUrl ?? staffItem?.imageUrl}
                category={veg.categoryName}
                alt={name(veg)}
                size="card"
                className="transition-[scale] duration-500 group-hover:scale-104 motion-reduce:transition-none sm:!aspect-[4/3] sm:!rounded-none sm:!border-0"
              />
              <span
                aria-hidden
                className="ring-gold/45 pointer-events-none absolute inset-1.5 rounded-lg ring-1 ring-inset max-sm:hidden"
              />
            </Link>

            <div className="flex min-w-0 items-start justify-between gap-1 sm:px-3">
              <div className="min-w-0">
                <h3 className="font-organic line-clamp-2 text-lg leading-tight font-semibold break-words">
                  {name(veg)}
                </h3>
                {subtitle(veg) && (
                  <p className="text-muted-foreground line-clamp-2 text-xs break-words">
                    {subtitle(veg)}
                  </p>
                )}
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
                sign={<VisibilityBadge visibility={visibility} />}
                wrapNumber={(number) =>
                  isOwner ? (
                    <Link
                      to={`/staff/quick-entry?for=prices&only=${veg.id}`}
                      aria-label={t('staff.catalog.changeStock', { name: name(veg) })}
                      className="hover:bg-secondary -mx-1.5 inline-flex min-h-8 items-center gap-1.5 rounded-md px-1.5 transition-colors pointer-coarse:min-h-11"
                    >
                      {number}
                      <PackagePlus
                        className="text-muted-foreground size-3.5 shrink-0"
                        aria-hidden
                      />
                    </Link>
                  ) : (
                    number
                  )
                }
              />
              {visibility.code === 'HIDDEN_STOCKED' && (
                <VisibilityStatusBlock visibility={visibility} withBadge={false} />
              )}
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

/** The heading of one part of the catalog, as over a chapter in a printed book. */
export function CatalogChapter({ category, count }: { category: string | null; count: number }) {
  const { t } = useTranslation()
  return (
    <div className="flex items-center gap-3">
      <h2 className="font-organic flex min-w-0 items-center gap-2.5 text-xl leading-tight font-semibold sm:text-2xl">
        <span
          aria-hidden
          className={cn(
            'size-2.5 shrink-0 rotate-45 rounded-[2px]',
            category ? getCategoryTheme(category).barClass : 'bg-muted-foreground/50',
          )}
        />
        <span className="min-w-0 break-words">
          {category ? translateCategory(category, t) : t('staff.catalog.notSoldYet')}
        </span>
      </h2>
      <span className="text-muted-foreground money-num shrink-0 text-sm font-semibold">
        {count}
      </span>
      <span aria-hidden className="gold-rule min-w-6 flex-1" />
    </div>
  )
}
