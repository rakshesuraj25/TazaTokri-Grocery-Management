import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { SectionHeader } from '@/components/SectionHeader'
import { VegetableImage } from '@/components/VegetableImage'
import { translateCategory } from '@/lib/i18nFormatters'
import type { PublicVegetable } from '../types'

interface ShopFeaturedCategoriesProps {
  /** Category names as the server sends them. */
  categories: string[]
  vegetables: PublicVegetable[]
  onSelectCategory: (cat: string) => void
}

/** "Shop by category": one picture tile per category, all in one row on a PC. */
export function ShopFeaturedCategories({
  categories,
  vegetables,
  onSelectCategory,
}: ShopFeaturedCategoriesProps) {
  const { t } = useTranslation()
  const tiles = useMemo(
    () =>
      categories.flatMap((category) => {
        const items = vegetables.filter((v) => v.category === category)
        const lead = items.find((v) => v.inStock) ?? items[0]
        return lead ? [{ category, lead, count: items.length }] : []
      }),
    [categories, vegetables],
  )

  if (tiles.length < 2) return null

  return (
    <section className="space-y-2.5">
      <SectionHeader title={t('shop.featuredCategories')} />
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-[repeat(auto-fit,minmax(11rem,1fr))] lg:gap-3">
        {tiles.map(({ category, lead, count }) => (
          <button
            key={category}
            type="button"
            onClick={() => onSelectCategory(category)}
            className="card-press bg-card border-border/80 flex min-w-0 items-center gap-2.5 rounded-xl border p-2 text-left shadow-[var(--shadow-card)]"
          >
            <VegetableImage
              nameEn={lead.nameEn}
              imageUrl={lead.imageUrl}
              category={lead.category}
              alt=""
              size="sm"
            />
            <span className="min-w-0 flex-1">
              <span className="text-foreground block text-sm leading-snug font-semibold break-words">
                {translateCategory(category, t)}
              </span>
              <span className="text-muted-foreground money-num block text-xs">
                {t('shop.categoryCount', { count })}
              </span>
            </span>
          </button>
        ))}
      </div>
    </section>
  )
}
