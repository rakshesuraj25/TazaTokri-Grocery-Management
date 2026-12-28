import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  CircleCheck,
  CircleDashed,
  History,
  LayoutGrid,
  Lightbulb,
  Mic,
  Monitor,
  Table2,
  Tag,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { DataTable } from '@/components/DataTable'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { CategoryChips, SearchBox } from '@/components/Filters'
import { CardGrid, PageShell, StickyBar } from '@/components/layout/PageShell'
import { LoadMore } from '@/components/LoadMore'
import { PageHeader } from '@/components/PageHeader'
import { StatGridSkeleton } from '@/components/Skeletons'
import { Stat, StatGrid } from '@/components/Stat'
import { VegetableImage } from '@/components/VegetableImage'
import { ViewSwitch } from '@/components/ViewSwitch'
import { ProductsTabs } from '@/features/catalog/components/ProductsTabs'
import { PriceLine } from '@/features/catalog/components/PriceLine'
import { useStaffCatalog } from '@/features/catalog/hooks'
import { matchesVegetableSearch } from '@/features/catalog/shopHelpers'
import type { StaffCatalogItem } from '@/features/catalog/types'
import { isNotSoldYet } from '@/features/catalog/visibility'
import { useShowMore } from '@/hooks/useShowMore'
import { useVegetableName } from '@/hooks/useVegetableName'
import { toApiError } from '@/lib/api'
import { translateUnit } from '@/lib/i18nFormatters'
import { cn } from '@/lib/utils'
import {
  PriceHistorySheet,
  PriceSuggestionDialog,
  SetPriceDialog,
} from '../components/PricingDialogs'
import { useSetPrice } from '../hooks'

type PriceFilter = 'all' | 'set' | 'unset'

const hasPrice = (item: StaffCatalogItem) => item.pricePerUnit !== null && item.pricePerUnit !== ''

export default function PricingPage() {
  const { t } = useTranslation()
  const catalog = useStaffCatalog()

  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('ALL')
  const [priceFilter, setPriceFilter] = useState<PriceFilter>('all')
  const [view, setView] = useState<'cards' | 'table'>('cards')
  const [editTarget, setEditTarget] = useState<StaffCatalogItem | null>(null)
  const [suggestTarget, setSuggestTarget] = useState<StaffCatalogItem | null>(null)
  const [historyTarget, setHistoryTarget] = useState<StaffCatalogItem | null>(null)

  const items = useMemo(() => catalog.data ?? [], [catalog.data])
  const categories = useMemo(() => Array.from(new Set(items.map((item) => item.category))), [items])
  const priced = useMemo(() => items.filter(hasPrice).length, [items])
  const unpriced = items.length - priced
  // In the shop but without a price: nobody can buy it. A new name without stock can wait.
  const cannotBeSold = useMemo(
    () => items.some((item) => !hasPrice(item) && !isNotSoldYet(item)),
    [items],
  )

  const filtered = useMemo(
    () =>
      items.filter((item) => {
        if (category !== 'ALL' && item.category !== category) return false
        if (priceFilter !== 'all' && hasPrice(item) !== (priceFilter === 'set')) return false
        return matchesVegetableSearch(item, search)
      }),
    [items, category, priceFilter, search],
  )
  const list = useShowMore(filtered, 24, `${search}|${category}|${priceFilter}`)

  const togglePriceFilter = (value: PriceFilter) =>
    setPriceFilter((now) => (now === value ? 'all' : value))
  const actions = {
    onSetPrice: setEditTarget,
    onSuggest: setSuggestTarget,
    onHistory: setHistoryTarget,
  }

  return (
    <PageShell>
      <PageHeader
        title={t('staff.pricing.title')}
        breadcrumbs={[
          { label: t('staff.groups.products'), to: '/staff/catalog' },
          { label: t('staff.pricing.title') },
        ]}
        tabs={<ProductsTabs />}
        actions={
          <>
            <Button size="sm" asChild>
              <Link to="/staff/quick-entry?for=prices">
                <Mic aria-hidden />
                {t('quickEntry.fillPrices')}
              </Link>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link to="/staff/price-suggestions">
                <Lightbulb aria-hidden />
                {t('dailyPrices.title')}
              </Link>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link to="/display/prices">
                <Monitor aria-hidden />
                {t('staff.pricing.chalkboardBoard')}
              </Link>
            </Button>
          </>
        }
      />

      {catalog.isLoading ? (
        <StatGridSkeleton count={3} />
      ) : (
        items.length > 0 && (
          <StatGrid>
            <Stat
              label={t('staff.stock.totalProducts')}
              value={items.length}
              icon={<Tag />}
              active={priceFilter === 'all'}
              onClick={() => setPriceFilter('all')}
            />
            <Stat
              label={t('pricing.priceSet')}
              value={priced}
              tone="positive"
              icon={<CircleCheck />}
              active={priceFilter === 'set'}
              onClick={() => togglePriceFilter('set')}
            />
            <Stat
              label={t('pricing.priceNotSet')}
              value={unpriced}
              tone={cannotBeSold ? 'danger' : 'neutral'}
              icon={<CircleDashed />}
              active={priceFilter === 'unset'}
              onClick={() => togglePriceFilter('unset')}
            />
          </StatGrid>
        )
      )}

      <StickyBar
        search={
          <SearchBox value={search} onChange={setSearch} placeholder={t('staff.sale.searchVeg')} />
        }
      >
        <CategoryChips
          categories={categories}
          value={category}
          onChange={setCategory}
          className="xl:flex-1"
        />
        <ViewSwitch
          label={t('common.view')}
          value={view}
          onChange={setView}
          options={[
            { value: 'cards', label: t('common.cardsView'), icon: LayoutGrid },
            { value: 'table', label: t('common.tableView'), icon: Table2 },
          ]}
        />
      </StickyBar>

      {catalog.isLoading ? (
        <CardGrid min="18rem">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="skeleton h-36 rounded-xl" />
          ))}
        </CardGrid>
      ) : catalog.isError ? (
        <ErrorState onRetry={() => void catalog.refetch()} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={t('common.noResults')}
          actionLabel={
            search || category !== 'ALL' || priceFilter !== 'all'
              ? t('common.resetFilters')
              : undefined
          }
          onAction={() => {
            setSearch('')
            setCategory('ALL')
            setPriceFilter('all')
          }}
        />
      ) : (
        <>
          {view === 'table' ? (
            <PriceTable items={list.visible} {...actions} />
          ) : (
            <CardGrid min="18rem">
              {list.visible.map((item) => (
                <PriceCard key={String(item.id)} item={item} {...actions} />
              ))}
            </CardGrid>
          )}
          <LoadMore
            shown={list.shown}
            total={list.total}
            hasMore={list.hasMore}
            onMore={list.showMore}
          />
        </>
      )}

      <SetPriceDialog vegetable={editTarget} onClose={() => setEditTarget(null)} />
      <PriceSuggestionDialog vegetable={suggestTarget} onClose={() => setSuggestTarget(null)} />
      <PriceHistorySheet vegetable={historyTarget} onClose={() => setHistoryTarget(null)} />
    </PageShell>
  )
}

interface PriceActions {
  onSetPrice: (item: StaffCatalogItem) => void
  onSuggest: (item: StaffCatalogItem) => void
  onHistory: (item: StaffCatalogItem) => void
}

function PriceCard({
  item,
  onSetPrice,
  onSuggest,
  onHistory,
}: { item: StaffCatalogItem } & PriceActions) {
  const { t } = useTranslation()
  const { name, subtitle } = useVegetableName()
  const label = name(item)
  return (
    <Card className={cn('flex flex-col gap-3 p-3', !hasPrice(item) && 'border-turmeric/60')}>
      <div className="flex items-center gap-3">
        <VegetableImage
          nameEn={item.nameEn}
          imageUrl={item.imageUrl}
          category={item.category}
          alt={label}
          size="sm"
        />
        <div className="min-w-0 flex-1">
          <h2 className="line-clamp-2 text-base leading-snug font-semibold break-words">{label}</h2>
          {subtitle(item) && (
            <p className="text-muted-foreground truncate text-xs">{subtitle(item)}</p>
          )}
          <div className="mt-0.5">
            <PriceLine
              name={label}
              price={hasPrice(item) ? item.pricePerUnit : null}
              unitLabel={translateUnit(item.baseUnit, t)}
            />
          </div>
        </div>
      </div>
      <div className="mt-auto flex items-center gap-2">
        <Button size="sm" className="flex-1" onClick={() => onSetPrice(item)}>
          <Tag aria-hidden />
          {t('staff.pricing.setPrice')}
        </Button>
        <Button variant="secondary" size="sm" className="flex-1" onClick={() => onSuggest(item)}>
          <Lightbulb aria-hidden />
          {t('staff.pricing.suggest')}
        </Button>
        <HistoryButton item={item} onHistory={onHistory} />
      </div>
    </Card>
  )
}

function HistoryButton({
  item,
  onHistory,
}: {
  item: StaffCatalogItem
  onHistory: PriceActions['onHistory']
}) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  return (
    <Button
      variant="ghost"
      size="sm"
      className="shrink-0 px-2.5 pointer-coarse:size-11"
      onClick={() => onHistory(item)}
      aria-label={`${t('staff.pricing.priceHistory')}: ${name(item)}`}
      title={t('staff.pricing.priceHistory')}
    >
      <History aria-hidden />
    </Button>
  )
}

/** The quickest way to change many prices: type the new price in the row and press Enter. */
function PriceTable({
  items,
  onSetPrice,
  onSuggest,
  onHistory,
}: { items: StaffCatalogItem[] } & PriceActions) {
  const { t } = useTranslation()
  const { name, subtitle } = useVegetableName()
  return (
    <DataTable stacked belowStickyBar aria-label={t('staff.pricing.title')}>
      <thead>
        <tr>
          <th className="text-left">{t('staff.purchase.vegetable')}</th>
          <th className="text-right">{t('staff.pricing.currentPrice')}</th>
          <th className="text-left">{t('pricing.newPrice')}</th>
          <th className="text-right">{t('common.actions')}</th>
        </tr>
      </thead>
      <tbody>
        {items.map((item) => (
          <tr key={String(item.id)}>
            <td>
              <div className="flex items-center gap-2.5">
                <VegetableImage
                  nameEn={item.nameEn}
                  imageUrl={item.imageUrl}
                  category={item.category}
                  alt=""
                  size="xs"
                />
                <div className="min-w-0">
                  <p className="font-semibold break-words">{name(item)}</p>
                  {subtitle(item) && (
                    <p className="text-muted-foreground text-xs">{subtitle(item)}</p>
                  )}
                </div>
              </div>
            </td>
            <td data-main="" className="text-right whitespace-nowrap">
              <PriceLine
                name={name(item)}
                price={hasPrice(item) ? item.pricePerUnit : null}
                unitLabel={translateUnit(item.baseUnit, t)}
              />
            </td>
            <td data-wide="">
              <InlinePrice item={item} />
            </td>
            <td data-wide="">
              <div className="flex items-center gap-1 md:justify-end">
                <Button variant="outline" size="sm" onClick={() => onSetPrice(item)}>
                  {t('staff.pricing.setPrice')}
                </Button>
                <Button variant="secondary" size="sm" onClick={() => onSuggest(item)}>
                  <Lightbulb aria-hidden />
                  {t('staff.pricing.suggest')}
                </Button>
                <HistoryButton item={item} onHistory={onHistory} />
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </DataTable>
  )
}

function InlinePrice({ item }: { item: StaffCatalogItem }) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const setPrice = useSetPrice()
  const [draft, setDraft] = useState('')

  const save = () => {
    const price = Number(draft)
    if (!Number.isFinite(price) || price <= 0) {
      toast.error(t('pricing.invalidPrice'))
      return
    }
    setPrice.mutate(
      { vegId: item.id, body: { pricePerUnit: price.toFixed(2) } },
      {
        onSuccess: () => {
          toast.success(t('pricing.quickUpdated', { name: name(item) }))
          setDraft('')
        },
        onError: (err) => toast.error(toApiError(err).message),
      },
    )
  }

  return (
    <form
      noValidate
      className="flex items-center gap-1.5"
      onSubmit={(event) => {
        event.preventDefault()
        if (draft.trim() && !setPrice.isPending) save()
      }}
    >
      <span className="text-muted-foreground text-sm" aria-hidden>
        ₹
      </span>
      <input
        type="number"
        inputMode="decimal"
        step="0.01"
        min="0.01"
        aria-label={t('pricing.newPriceFor', { name: name(item) })}
        placeholder={hasPrice(item) ? String(item.pricePerUnit) : '0.00'}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        className="border-input bg-card hover:border-primary/40 focus-visible:border-primary focus-visible:ring-ring/25 h-9 w-24 rounded-lg border px-2.5 text-base transition-colors focus-visible:ring-3 focus-visible:outline-none sm:text-sm pointer-coarse:h-11"
      />
      <Button
        type="submit"
        size="sm"
        loading={setPrice.isPending}
        className={cn(!draft.trim() && 'invisible')}
      >
        {t('common.save')}
      </Button>
    </form>
  )
}
