import { useTranslation } from 'react-i18next'
import { Heart, ShoppingBasket } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { CardGrid } from '@/components/layout/PageShell'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { SectionHeader } from '@/components/SectionHeader'
import { StatusBadge } from '@/components/StatusBadge'
import { Stepper } from '@/components/Stepper'
import { VegetableImage } from '@/components/VegetableImage'
import { useVegetableName } from '@/hooks/useVegetableName'
import { useCartStore } from '@/features/cart/store'
import type { PublicVegetable } from '@/features/catalog/types'
import { translatePackLabel } from '@/lib/i18nFormatters'
import { dec, formatPrice } from '@/lib/money'
import type { ComboDto } from '../types'

interface ShopCombosSectionProps {
  combos: ComboDto[]
  usualVegetables?: PublicVegetable[]
}

/** Combo packs in the shop: what is inside, the pack price and what it saves. */
export function ShopCombosSection({ combos, usualVegetables = [] }: ShopCombosSectionProps) {
  const { t, i18n } = useTranslation()
  const { name } = useVegetableName()
  const cartCombos = useCartStore((s) => s.combos)
  const addCombo = useCartStore((s) => s.addCombo)
  const updateComboCount = useCartStore((s) => s.updateComboCount)

  if (combos.length === 0) return null

  const usualIdSet = new Set(usualVegetables.map((v) => String(v.id)))

  const getComboDescription = (combo: ComboDto): string | null => {
    if (i18n.language === 'mr' && combo.descriptionMr) return combo.descriptionMr
    if (i18n.language === 'hi' && combo.descriptionHi) return combo.descriptionHi
    return combo.descriptionEn ?? null
  }

  return (
    <section className="space-y-2.5" data-testid="shop-combos-section">
      <SectionHeader title={t('combos.sectionTitle')} count={combos.length} />

      <CardGrid min="19rem">
        {combos.map((combo) => {
          const inCart = cartCombos.find((c) => String(c.comboId) === String(combo.id))
          const isRecommended = combo.items.some((item) => usualIdSet.has(String(item.vegetableId)))
          const hasSavings = dec(combo.savingsAmount).gt(0)
          const contentsSummary = combo.items
            .map((item) => `${name(item)} (${translatePackLabel(item.unitLabel, t)})`)
            .join(', ')
          const maxCap = combo.maxAvailableCombos > 0 ? Math.min(combo.maxAvailableCombos, 10) : 0
          const canAddMore = combo.inStock && (inCart?.count ?? 0) < maxCap
          const desc = getComboDescription(combo)

          return (
            <Card
              key={String(combo.id)}
              data-testid={`combo-card-${combo.id}`}
              className="card-press flex h-full flex-col gap-3 p-3.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-foreground text-base leading-snug font-bold break-words">
                    {name(combo)}
                  </h3>
                  {desc && (
                    <p className="text-muted-foreground line-clamp-2 text-xs leading-relaxed">
                      {desc}
                    </p>
                  )}
                </div>
                {hasSavings && (
                  <Badge variant="warning" className="shrink-0 rounded-md font-bold">
                    {t('combos.saveBadge', { amount: formatPrice(combo.savingsAmount) })}
                  </Badge>
                )}
              </div>

              <ul className="flex flex-wrap gap-1.5">
                {combo.items.map((item) => (
                  <li
                    key={String(item.vegetableId)}
                    className="bg-surface-subtle inline-flex items-center gap-1.5 rounded-full py-0.5 pr-2.5 pl-0.5 text-xs"
                  >
                    <VegetableImage
                      nameEn={item.nameEn}
                      imageUrl={item.imageUrl}
                      alt=""
                      size="xs"
                      className="!size-6 !rounded-full"
                    />
                    <span>
                      {name(item)}{' '}
                      <strong className="font-semibold">
                        {translatePackLabel(item.unitLabel, t)}
                      </strong>
                    </span>
                  </li>
                ))}
              </ul>

              {isRecommended && (
                <p className="text-primary flex items-center gap-1.5 text-xs font-semibold">
                  <Heart className="size-3.5 shrink-0" aria-hidden />
                  {t('combos.recommendedBadge')}
                </p>
              )}

              <div className="border-border/70 mt-auto flex items-center justify-between gap-2 border-t pt-3">
                <p className="flex flex-wrap items-baseline gap-x-2">
                  <MoneyDisplay
                    trimZeroPaise
                    value={combo.sellingPrice}
                    className="font-display text-foreground text-lg font-extrabold"
                  />
                  {combo.regularCombinedPrice !== null && hasSavings && (
                    <span className="text-muted-foreground money-num text-sm line-through">
                      {formatPrice(combo.regularCombinedPrice)}
                    </span>
                  )}
                </p>

                {!combo.inStock ? (
                  <StatusBadge kind="stock" status="OUT_OF_STOCK" />
                ) : inCart ? (
                  <Stepper
                    count={inCart.count}
                    canIncrease={canAddMore}
                    onChange={(count) => updateComboCount(String(combo.id), count)}
                  />
                ) : (
                  <Button
                    size="sm"
                    onClick={() =>
                      addCombo({
                        comboId: String(combo.id),
                        count: 1,
                        nameEn: combo.nameEn,
                        nameMr: combo.nameMr ?? undefined,
                        nameHi: combo.nameHi ?? undefined,
                        sellingPrice: String(combo.sellingPrice),
                        regularCombinedPrice:
                          combo.regularCombinedPrice !== null
                            ? String(combo.regularCombinedPrice)
                            : null,
                        maxAvailableCombos: combo.maxAvailableCombos,
                        contentsSummary,
                      })
                    }
                    className="shrink-0 rounded-lg px-3.5 text-sm pointer-coarse:h-11"
                  >
                    <ShoppingBasket aria-hidden />
                    {t('combos.addCombo')}
                  </Button>
                )}
              </div>
            </Card>
          )
        })}
      </CardGrid>
    </section>
  )
}
