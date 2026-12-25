import { useTranslation } from 'react-i18next'
import { FilterChips, FilterSelect, SearchBox } from '@/components/Filters'
import { StickyBar } from '@/components/layout/PageShell'
import { translateCategory } from '@/lib/i18nFormatters'

export type StockFilter = 'all' | 'in_stock' | 'low' | 'out' | 'available'
export type StockSort = 'name' | 'stockAsc' | 'stockDesc'

interface StockToolbarProps {
  search: string
  onSearchChange: (val: string) => void
  filter: StockFilter
  onFilterChange: (val: StockFilter) => void
  sort: StockSort
  onSortChange: (val: StockSort) => void
  categories: string[]
  category: string
  onCategoryChange: (cat: string) => void
}

export function StockToolbar({
  search,
  onSearchChange,
  filter,
  onFilterChange,
  sort,
  onSortChange,
  categories,
  category,
  onCategoryChange,
}: StockToolbarProps) {
  const { t } = useTranslation()

  return (
    <StickyBar
      search={
        <SearchBox
          value={search}
          onChange={onSearchChange}
          placeholder={t('staff.stock.searchVeg')}
        />
      }
    >
      {categories.length > 1 && (
        <FilterSelect
          label={t('staff.catalog.category')}
          value={category}
          onChange={onCategoryChange}
          options={[
            { value: 'ALL', label: t('staff.stock.allCategories') },
            ...categories.map((c) => ({ value: c, label: translateCategory(c, t) })),
          ]}
        />
      )}
      <FilterChips<StockFilter>
        label={t('common.status')}
        value={filter}
        onChange={onFilterChange}
        options={[
          { value: 'all', label: t('common.all') },
          { value: 'in_stock', label: t('common.inStock') },
          { value: 'low', label: t('staff.stock.lowStock') },
          { value: 'out', label: t('common.outOfStock') },
          { value: 'available', label: t('staff.stock.availableToggle') },
        ]}
      />
      <FilterSelect<StockSort>
        className="xl:ml-auto"
        label={t('common.sort')}
        value={sort}
        onChange={onSortChange}
        options={[
          { value: 'name', label: t('staff.stock.sortName') },
          { value: 'stockAsc', label: t('staff.stock.sortLowFirst') },
          { value: 'stockDesc', label: t('staff.stock.sortHighFirst') },
        ]}
      />
    </StickyBar>
  )
}
