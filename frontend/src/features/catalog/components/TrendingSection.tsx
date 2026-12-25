import { useTranslation } from 'react-i18next'
import { useTrendingIds } from '../hooks'
import type { PublicVegetable } from '../types'
import { ProductShelf } from './ProductShelf'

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
  if (items.length === 0) return null

  return (
    <ProductShelf
      title={t('trending.title')}
      vegetables={items}
      data-testid="shop-trending-section"
    />
  )
}
