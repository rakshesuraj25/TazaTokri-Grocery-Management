import { useTranslation } from 'react-i18next'
import { Heart, PackageCheck, TrendingDown } from 'lucide-react'
import { CategoryChips, FilterToggle, SearchBox } from '@/components/Filters'
import { StickyBar } from '@/components/layout/PageShell'

interface ShopToolbarProps {
  search: string
  onSearchChange: (value: string) => void
  category: string
  onCategoryChange: (value: string) => void
  inStockOnly: boolean
  onInStockOnlyChange: (value: boolean) => void
  /** Category names as the server sends them. */
  categories: string[]
  /** How many vegetables there are in all. */
  total: number
  favouritesCount: number
  /** How many vegetables went down in price since yesterday. */
  cheaperCount: number
}

/** Search and categories of the shop; stays under the top bar while the customer scrolls. */
export function ShopToolbar({
  search,
  onSearchChange,
  category,
  onCategoryChange,
  inStockOnly,
  onInStockOnlyChange,
  categories,
  total,
  favouritesCount,
  cheaperCount,
}: ShopToolbarProps) {
  const { t } = useTranslation()
  const favouritesOnly = category === 'FAVOURITES'
  const cheaperOnly = category === 'CHEAPER'

  return (
    <StickyBar
      search={<SearchBox value={search} onChange={onSearchChange} placeholder={t('shop.search')} />}
    >
      {(cheaperCount > 0 || cheaperOnly) && (
        <FilterToggle
          pressed={cheaperOnly}
          onChange={(on) => onCategoryChange(on ? 'CHEAPER' : 'ALL')}
          icon={TrendingDown}
        >
          {t('shop.cheaperNow')} ({cheaperCount})
        </FilterToggle>
      )}
      <CategoryChips
        categories={categories}
        allLabel={total > 0 ? `${t('common.all')} (${total})` : t('common.all')}
        value={category}
        onChange={onCategoryChange}
      />
      <FilterToggle pressed={inStockOnly} onChange={onInStockOnlyChange} icon={PackageCheck}>
        {t('common.inStock')}
      </FilterToggle>
      {(favouritesCount > 0 || favouritesOnly) && (
        <FilterToggle
          pressed={favouritesOnly}
          onChange={(on) => onCategoryChange(on ? 'FAVOURITES' : 'ALL')}
          icon={Heart}
        >
          {t('shop.favourites')}
        </FilterToggle>
      )}
    </StickyBar>
  )
}
