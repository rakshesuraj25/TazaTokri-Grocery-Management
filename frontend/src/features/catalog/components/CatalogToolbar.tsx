import { useTranslation } from 'react-i18next'
import { FilterChips, FilterSelect, SearchBox } from '@/components/Filters'
import { StickyBar } from '@/components/layout/PageShell'
import { translateCategory } from '@/lib/i18nFormatters'

export type CatalogStatusFilter = 'all' | 'available' | 'hidden_stocked' | 'out' | 'noprice'

interface CatalogToolbarProps {
  search: string
  onSearchChange: (val: string) => void
  /** Category names, without 'ALL'. */
  categories: string[]
  catFilter: string
  onCatFilterChange: (cat: string) => void
  statusFilter: CatalogStatusFilter
  onStatusFilterChange: (status: CatalogStatusFilter) => void
  /** How many vegetables each status has. */
  counts: Record<CatalogStatusFilter, number>
}

/** Search and filters of the catalog; stays in view while the cards scroll. */
export function CatalogToolbar({
  search,
  onSearchChange,
  categories,
  catFilter,
  onCatFilterChange,
  statusFilter,
  onStatusFilterChange,
  counts,
}: CatalogToolbarProps) {
  const { t } = useTranslation()

  return (
    <StickyBar
      search={
        <SearchBox
          value={search}
          onChange={onSearchChange}
          placeholder={t('staff.sale.searchVeg')}
        />
      }
    >
      <FilterSelect
        label={t('staff.catalog.category')}
        value={catFilter}
        onChange={onCatFilterChange}
        options={[
          { value: 'ALL', label: t('staff.stock.allCategories') },
          ...categories.map((c) => ({ value: c, label: translateCategory(c, t) })),
        ]}
      />
      <FilterChips<CatalogStatusFilter>
        label={t('common.status')}
        value={statusFilter}
        onChange={onStatusFilterChange}
        options={(
          [
            { value: 'all', label: t('common.all') },
            { value: 'available', label: t('staff.catalog.availableToggle') },
            { value: 'hidden_stocked', label: t('staff.catalog.filterHidden') },
            { value: 'out', label: t('common.outOfStock') },
            { value: 'noprice', label: t('staff.catalog.filterNoPrice') },
          ] as const
        ).map((option) => ({ ...option, count: counts[option.value] }))}
      />
    </StickyBar>
  )
}
