import { useTranslation } from 'react-i18next'
import { Heart, PackageCheck, RotateCcw, TrendingDown } from 'lucide-react'
import { CategoryChips, FilterToggle, SearchBox } from '@/components/Filters'
import { StickyBar } from '@/components/layout/PageShell'
import { BUY_AGAIN } from '../useShopPanel'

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
  /** How many of the vegetables this customer bought before. */
  againCount: number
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
  againCount,
}: ShopToolbarProps) {
  const { t } = useTranslation()
  const favouritesOnly = category === 'FAVOURITES'
  const cheaperOnly = category === 'CHEAPER'
  const againOnly = category === BUY_AGAIN.list

  return (
    <StickyBar
      search={<SearchBox value={search} onChange={onSearchChange} placeholder={t('shop.search')} />}
    >
      {(againCount > 0 || againOnly) && (
        <FilterToggle
          pressed={againOnly}
          onChange={(on) => onCategoryChange(on ? BUY_AGAIN.list : 'ALL')}
          icon={RotateCcw}
        >
          {t('shop.buyAgain')}
        </FilterToggle>
      )}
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
