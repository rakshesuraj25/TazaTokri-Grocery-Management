import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { LayoutGrid, List, Plus, Search, ShoppingBag, Sprout } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { FilterSelect } from '@/components/Filters'
import { PageShell } from '@/components/layout/PageShell'
import { LoadMore } from '@/components/LoadMore'
import { EstimatedAmount } from '@/components/MoneyDisplay'
import { ProductGridSkeleton } from '@/components/Skeletons'
import { ViewSwitch } from '@/components/ViewSwitch'
import { useCartStore } from '@/features/cart/store'
import { pruneCartWithCatalog } from '@/features/cart/pruneCart'
import { CartDrawer } from '@/features/cart/components/CartDrawer'
import { useAuthStore } from '@/features/auth/store'
import { usePublicCombos } from '@/features/combos/hooks'
import { ShopCombosSection } from '@/features/combos/components/ShopCombosSection'
import { SaveCurrentBasketDialog } from '@/features/baskets/components/SaveCurrentBasketDialog'
import { SavedBasketsSection } from '@/features/baskets/components/SavedBasketsSection'
import { useSavedBaskets } from '@/features/baskets/hooks'
import { useCustomerOrders } from '@/features/orders/hooks'
import { buildUsualVegetables } from '@/features/orders/orderAgain'
import { useShowMore } from '@/hooks/useShowMore'
import { useVegetableName } from '@/hooks/useVegetableName'
import { usePublicStoreSettings } from '@/features/settings/hooks'
import { estimateDeliveryFee } from '@/lib/businessRules'
import { translateCategory } from '@/lib/i18nFormatters'
import { addMoney, mulMoney, subMoney, sumMoney, formatPrice } from '@/lib/money'
import { usePublicVegetables, useTrendingIds } from '../hooks'
import { useFavouritesStore } from '../favouritesStore'
import { friendsFor } from '../friends'
import { SHOP_GRID } from '../shopGrid'
import {
  filterVegetablesBySearch,
  sortPublicOptions,
  sortPublicVegetables,
  type ShopSortOption,
  isCheaperNow,
} from '../shopHelpers'
import { ListToBasketDialog } from '../components/ListToBasketDialog'
import { ProductShelf } from '../components/ProductShelf'
import { ShopFeaturedCategories } from '../components/ShopFeaturedCategories'
import { ShopHero } from '../components/ShopHero'
import { ShopToolbar } from '../components/ShopToolbar'
import { ShopTrustFooter } from '../components/ShopTrustFooter'
import { TrendingSection } from '../components/TrendingSection'
import { VegetableCard } from '../components/VegetableCard'

const SHOP_VIEW_KEY = 'tazatokri-shop-view'
type ShopView = 'card' | 'row'

/** How long the parts above the list may keep the vegetables waiting. */
const LONGEST_WAIT_MS = 1000

/** True until a request has answered, or failed, for the first time. */
const isFirstTry = (request: { isLoading: boolean; failureCount: number }) =>
  request.isLoading && request.failureCount === 0

function savedView(): ShopView {
  try {
    return localStorage.getItem(SHOP_VIEW_KEY) === 'row' ? 'row' : 'card'
  } catch {
    return 'card'
  }
}

export default function ShopPage() {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)

  const catalog = usePublicVegetables()
  const publicCombos = usePublicCombos()
  const { settings } = usePublicStoreSettings()
  // Only customers have order history; owner/staff browsing the shop would just get 403s.
  const pastOrders = useCustomerOrders(0, Boolean(user?.roles.includes('CUSTOMER')))
  const trending = useTrendingIds()
  const savedBaskets = useSavedBaskets(Boolean(user))
  const items = useCartStore((s) => s.items)
  const combos = useCartStore((s) => s.combos)
  const addItem = useCartStore((s) => s.addItem)
  const replaceItems = useCartStore((s) => s.replaceItems)
  const favouriteIds = useFavouritesStore((s) => s.ids)

  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState<ShopSortOption>('name')
  const [category, setCategory] = useState<string>('ALL')
  const [inStockOnly, setInStockOnly] = useState(false)
  const [view, setView] = useState<ShopView>(savedView)
  const [cartOpen, setCartOpen] = useState(false)
  const [saveBasketOpen, setSaveBasketOpen] = useState(false)
  const [listOpen, setListOpen] = useState(false)
  const [prunedNames, setPrunedNames] = useState<string[]>([])

  const changeView = (next: ShopView) => {
    setView(next)
    try {
      localStorage.setItem(SHOP_VIEW_KEY, next)
    } catch {
      /* ignore */
    }
  }

  useEffect(() => {
    const onOpenCart = () => setCartOpen(true)
    window.addEventListener('tazatokri:open-cart', onOpenCart)
    return () => window.removeEventListener('tazatokri:open-cart', onOpenCart)
  }, [])

  // Prune cart lines missing/out-of-stock/unpriced once live catalog loads, preserving clientRef
  useEffect(() => {
    if (!catalog.data || items.length === 0) return
    const { validItems, removedItems } = pruneCartWithCatalog(items, catalog.data)
    if (removedItems.length > 0) {
      replaceItems(validItems)
      setPrunedNames(removedItems.map((r) => r.nameEn))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catalog.data])

  const vegetables = useMemo(() => catalog.data ?? [], [catalog.data])
  const categories = useMemo(
    () => Array.from(new Set(vegetables.map((v) => v.category))),
    [vegetables],
  )
  const cheaperCount = useMemo(() => vegetables.filter(isCheaperNow).length, [vegetables])
  const usualVegetables = useMemo(
    () => buildUsualVegetables(pastOrders.data ?? [], vegetables, 4),
    [pastOrders.data, vegetables],
  )

  const friends = useMemo(
    () =>
      friendsFor(
        vegetables.filter((v) => v.inStock),
        favouriteIds,
        usualVegetables,
      ),
    [vegetables, favouriteIds, usualVegetables],
  )

  const filtered = useMemo(() => {
    const byCategoryAndStock = vegetables.filter((v) => {
      if (inStockOnly && !v.inStock) return false
      if (category === 'ALL') return true
      if (category === 'FAVOURITES') return favouriteIds.includes(String(v.id))
      if (category === 'CHEAPER') return isCheaperNow(v)
      return v.category === category
    })
    const matches = filterVegetablesBySearch(byCategoryAndStock, search)
    return sortPublicVegetables(matches, sortBy, (veg) => name(veg))
  }, [vegetables, category, favouriteIds, inStockOnly, name, search, sortBy])

  const list = useShowMore(filtered, 24, `${category}|${inStockOnly}|${search}|${sortBy}|${view}`)
  const hasCatalogData = vegetables.length > 0
  const query = search.trim()
  /** Somebody who searches or filters wants the vegetables, not the welcome and the offers above them. */
  const onlyResults = query !== '' || category !== 'ALL' || inStockOnly
  /**
   * The parts above the list have their own requests. They appear together with it, so nothing jumps while
   * reading, but they may hold the vegetables back for a moment only. Once shown, the list never goes away
   * again: a part that failed asks again when it is drawn, which must not close the page.
   */
  const [opened, setOpened] = useState(false)
  const listReady = !catalog.isPending
  const partsReady =
    onlyResults || ![trending, publicCombos, pastOrders, savedBaskets].some(isFirstTry)
  if (!opened && listReady && partsReady) setOpened(true)
  useEffect(() => {
    if (opened || !listReady) return
    const timer = setTimeout(() => setOpened(true), LONGEST_WAIT_MS)
    return () => clearTimeout(timer)
  }, [opened, listReady])
  const isOpening = !opened

  const subtotal = useMemo(
    () =>
      addMoney(
        sumMoney(items.map((i) => mulMoney(i.pricePerUnit, i.count))),
        sumMoney(combos.map((c) => mulMoney(c.sellingPrice, c.count))),
      ),
    [items, combos],
  )
  const estimatedTotal = useMemo(
    () => addMoney(subtotal, estimateDeliveryFee(subtotal, settings)),
    [subtotal, settings],
  )
  const totalCartLines =
    items.reduce((acc, i) => acc + i.count, 0) + combos.reduce((acc, c) => acc + c.count, 0)

  const handleCheckout = () => {
    setCartOpen(false)
    navigate(user ? '/shop/checkout' : '/login?next=%2Fshop%2Fcheckout')
  }

  const handleOpenSaveBasket = () => {
    setCartOpen(false)
    if (!user) {
      navigate('/login?next=%2Fshop')
      return
    }
    setSaveBasketOpen(true)
  }

  const handleOpenList = () => {
    if (!user) {
      navigate('/login?next=%2Fshop')
      return
    }
    setListOpen(true)
  }

  const handleAddAllUsuals = () => {
    let added = 0
    for (const veg of usualVegetables) {
      if (!veg.inStock) continue
      const sorted = sortPublicOptions(veg.options)
      const defOpt = sorted.find((o) => o.defaultOption) ?? sorted[0]
      if (!defOpt || defOpt.price === null || defOpt.price === undefined) continue
      addItem({
        vegetableId: String(veg.id),
        unitId: String(defOpt.unitId),
        count: 1,
        nameEn: veg.nameEn,
        nameMr: veg.nameMr ?? undefined,
        nameHi: veg.nameHi ?? undefined,
        unitLabel: defOpt.label,
        pricePerUnit: String(defOpt.price),
        quantityInBaseUnit: String(defOpt.quantityInBaseUnit),
        availableStock:
          veg.availableStock !== undefined && veg.availableStock !== null
            ? String(veg.availableStock)
            : undefined,
      })
      added += 1
    }
    if (added > 0) toast.success(t('orders.orderAgainAdded'))
  }

  const clearFilters = () => {
    setSearch('')
    setCategory('ALL')
    setInStockOnly(false)
  }

  const openCategory = (next: string) => {
    setCategory(next)
    if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: 'instant' })
  }

  const listTitle = query
    ? t('shop.resultsFor', { text: query })
    : category === 'FAVOURITES'
      ? t('shop.favourites')
      : category === 'CHEAPER'
        ? t('shop.cheaperNow')
        : category !== 'ALL'
          ? translateCategory(category, t)
          : t('shop.catalogHeading')
  const ListHeading = onlyResults ? 'h1' : 'h2'

  /** Without a "usual" list the packs stand beside what is trending, so no half of the row stays empty. */
  const combosBeside = usualVegetables.length === 0
  const comboPacks = (
    <ShopCombosSection combos={publicCombos.data ?? []} usualVegetables={usualVegetables} />
  )

  return (
    <PageShell className="space-y-6">
      <ShopToolbar
        search={search}
        onSearchChange={setSearch}
        category={category}
        onCategoryChange={setCategory}
        inStockOnly={inStockOnly}
        onInStockOnlyChange={setInStockOnly}
        categories={categories}
        favouritesCount={favouriteIds.length}
        cheaperCount={cheaperCount}
      />

      {!settings.storeOpen && (
        <p
          role="status"
          className="bg-turmeric-light text-turmeric-foreground border-turmeric/40 rounded-xl border px-4 py-3 text-sm font-medium"
        >
          {t('shop.storePausedBanner')}
        </p>
      )}

      {!onlyResults && (
        <ShopHero
          onOpenList={catalog.isPending || hasCatalogData ? handleOpenList : undefined}
          friends={friends}
          onPickFriend={(vegetable) => setSearch(name(vegetable))}
        />
      )}

      {isOpening ? (
        <div className="@container">
          <ProductGridSkeleton count={12} className={SHOP_GRID} />
        </div>
      ) : (
        <>
          {!onlyResults && (
            <>
              {/* Side by side on a PC; when there is only one of them it gets the full width. */}
              <div className="grid gap-6 empty:hidden max-xl:grid-cols-1 xl:auto-cols-fr xl:grid-flow-col">
                {usualVegetables.length > 0 && (
                  <ProductShelf
                    data-testid="shop-your-usual-section"
                    title={t('shop.yourUsual')}
                    vegetables={usualVegetables}
                    priority
                    action={
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleAddAllUsuals}
                        className="pointer-coarse:h-11"
                      >
                        <Plus aria-hidden />
                        {t('shop.addAllUsuals')}
                      </Button>
                    }
                  />
                )}
                <TrendingSection catalog={vegetables} />
                {combosBeside && comboPacks}
              </div>

              {user && <SavedBasketsSection compact />}

              {!combosBeside && comboPacks}

              <ShopFeaturedCategories
                categories={categories}
                vegetables={vegetables}
                onSelectCategory={openCategory}
              />
            </>
          )}

          <section className="@container space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
              <div className="flex min-w-0 items-baseline gap-2.5">
                <ListHeading className="font-organic text-foreground min-w-0 text-2xl leading-tight font-semibold break-words">
                  {listTitle}
                </ListHeading>
                {hasCatalogData && (
                  <span className="text-muted-foreground money-num shrink-0 text-sm" role="status">
                    {t('shop.categoryCount', { count: filtered.length })}
                  </span>
                )}
              </div>
              {hasCatalogData && (
                <div className="ml-auto flex items-center gap-2">
                  <FilterSelect
                    label={t('common.sort')}
                    value={sortBy}
                    onChange={setSortBy}
                    options={[
                      { value: 'name', label: t('shop.sortName') },
                      { value: 'priceAsc', label: t('shop.sortPriceAsc') },
                      { value: 'priceDesc', label: t('shop.sortPriceDesc') },
                    ]}
                  />
                  <ViewSwitch
                    label={t('shop.viewLabel')}
                    value={view}
                    onChange={changeView}
                    options={[
                      {
                        value: 'card',
                        label: t('shop.viewCards'),
                        icon: LayoutGrid,
                        testId: 'shop-view-card',
                      },
                      {
                        value: 'row',
                        label: t('shop.viewList'),
                        icon: List,
                        testId: 'shop-view-row',
                      },
                    ]}
                  />
                </div>
              )}
            </div>

            {catalog.isError ? (
              <ErrorState onRetry={() => void catalog.refetch()} />
            ) : !hasCatalogData ? (
              <EmptyState
                icon={<Sprout className="size-8" aria-hidden />}
                title={t('shop.emptyCatalog')}
                actionLabel={t('common.retry')}
                onAction={() => void catalog.refetch()}
              />
            ) : filtered.length === 0 ? (
              <EmptyState
                icon={<Search className="size-8" aria-hidden />}
                title={t('common.noResults')}
                description={t('shop.noSearchMatchHint')}
                actionLabel={t('shop.clearFilters')}
                onAction={clearFilters}
              />
            ) : (
              <>
                <div
                  id="shop-catalog"
                  className={
                    view === 'row'
                      ? 'grid grid-cols-1 gap-2 @4xl:grid-cols-2 @min-[84rem]:grid-cols-3'
                      : SHOP_GRID
                  }
                >
                  {list.visible.map((veg, idx) => (
                    <VegetableCard
                      key={veg.id}
                      vegetable={veg}
                      priority={onlyResults && idx < 4}
                      layout={view}
                    />
                  ))}
                </div>
                <LoadMore
                  shown={list.shown}
                  total={list.total}
                  hasMore={list.hasMore}
                  onMore={list.showMore}
                />
              </>
            )}
          </section>
        </>
      )}

      <ShopTrustFooter />

      {/* Phones: the cart stays in reach, with how much is missing for free delivery. */}
      {(totalCartLines > 0 || prunedNames.length > 0) && (
        <div
          data-cart-bar
          className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-xl px-3 pb-2 lg:hidden"
        >
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="bg-primary text-primary-foreground hover:bg-deep-green flex min-h-14 w-full items-center gap-3 rounded-xl px-4 py-2 text-left shadow-[var(--shadow-floating)] transition-colors"
          >
            <ShoppingBag className="size-5 shrink-0" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold">
                {t('shop.viewCart')} ({totalCartLines})
              </span>
              {subtotal.gt(0) && (
                <span className="block text-xs leading-snug opacity-90">
                  {subtotal.lt(settings.minOrder)
                    ? t('shop.minOrderHint', {
                        amount: formatPrice(subMoney(settings.minOrder, subtotal)),
                        min: formatPrice(settings.minOrder),
                      })
                    : subtotal.lt(settings.freeDeliveryAbove)
                      ? t('shop.freeDeliveryHint', {
                          amount: formatPrice(subMoney(settings.freeDeliveryAbove, subtotal)),
                        })
                      : t('shop.freeDeliveryMet')}
                </span>
              )}
            </span>
            <EstimatedAmount
              trimZeroPaise
              value={subtotal.gt(0) ? estimatedTotal.toFixed(2) : '0.00'}
              className="font-display shrink-0 text-base font-extrabold [&>span:last-child]:text-current [&>span:last-child]:opacity-90"
            />
          </button>
        </div>
      )}

      <CartDrawer
        open={cartOpen}
        onOpenChange={setCartOpen}
        onCheckout={handleCheckout}
        onSaveAsBasket={handleOpenSaveBasket}
        prunedNames={prunedNames}
        onDismissPruned={() => setPrunedNames([])}
      />

      <ListToBasketDialog open={listOpen} onOpenChange={setListOpen} catalog={vegetables} />
      <SaveCurrentBasketDialog
        open={saveBasketOpen}
        items={items}
        onClose={() => setSaveBasketOpen(false)}
      />
    </PageShell>
  )
}
