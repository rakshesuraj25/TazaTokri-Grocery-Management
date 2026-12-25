import { useTranslation } from 'react-i18next'
import { Heart, PackageCheck } from 'lucide-react'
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
  favouritesCount: number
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
  favouritesCount,
}: ShopToolbarProps) {
  const { t } = useTranslation()
  const favouritesOnly = category === 'FAVOURITES'

  return (
    <StickyBar
      search={<SearchBox value={search} onChange={onSearchChange} placeholder={t('shop.search')} />}
    >
      <CategoryChips
        categories={categories}
        allLabel={t('common.all')}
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
