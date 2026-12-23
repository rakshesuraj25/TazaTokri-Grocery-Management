import { useTranslation } from 'react-i18next'
import { SectionHeader } from '@/components/SectionHeader'
import { useTrendingIds } from '../hooks'
import type { PublicVegetable } from '../types'
import { VegetableCard } from './VegetableCard'

/**
 * Phase 5.5: "Trending this week" on the shop page. Ids come from the server; cards use the catalog the shop
 * already loaded, so prices and stock are current. Hidden when nothing is trending.
 */
export function TrendingSection({ catalog }: { catalog: PublicVegetable[] }) {
  const { t } = useTranslation()
  const trendingIds = useTrendingIds()
  const byId = new Map(catalog.map((v) => [v.id, v]))
  const items = (trendingIds.data ?? [])
    .map((id) => byId.get(id))
    .filter((v): v is PublicVegetable => Boolean(v && v.inStock))
    .slice(0, 4)
  if (items.length === 0) return null

  return (
    <section className="space-y-3" data-testid="shop-trending-section">
      <SectionHeader title={t('trending.title')} count={items.length} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 lg:gap-5">
        {items.map((veg) => (
          <VegetableCard key={`trending-${veg.id}`} vegetable={veg} />
        ))}
      </div>
    </section>
  )
}
