import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { LayoutGrid, List, Plus, Search, Sprout } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { FilterSelect } from '@/components/Filters'
import { PageShell } from '@/components/layout/PageShell'
import { LoadMore } from '@/components/LoadMore'
import { ProductGridSkeleton } from '@/components/Skeletons'
import { ViewSwitch } from '@/components/ViewSwitch'
import { cartItemOf } from '@/features/cart/cartItem'
import { useCartStore } from '@/features/cart/store'
import { pruneCartWithCatalog } from '@/features/cart/pruneCart'
import { CartBar } from '@/features/cart/components/CartBar'
import { CartDrawer } from '@/features/cart/components/CartDrawer'
import { useAuthStore } from '@/features/auth/store'
import { usePublicCombos } from '@/features/combos/hooks'
import { ShopCombosSection } from '@/features/combos/components/ShopCombosSection'
import { SaveCurrentBasketDialog } from '@/features/baskets/components/SaveCurrentBasketDialog'
import { SavedBasketsSection } from '@/features/baskets/components/SavedBasketsSection'
import { useSavedBaskets } from '@/features/baskets/hooks'
import { ChefPanel } from '@/features/chef/components/ChefPanel'
import { DishShelf } from '@/features/dishes/components/DishShelf'
import { HealthyTokri } from '@/features/dishes/components/HealthyTokri'
import {
  bySlug,
  dishById,
  dishesOfTheDay,
  dishesWith,
  findDishes,
} from '@/features/dishes/dishPlan'
import { RunningOrder } from '@/features/orders/components/RunningOrder'
import { useCustomerOrders } from '@/features/orders/hooks'
import { buildUsualVegetables } from '@/features/orders/orderAgain'
import { SeasonShelf } from '@/features/story/components/SeasonShelf'
import { ShetiToGhar } from '@/features/story/components/ShetiToGhar'
import { useShowMore } from '@/hooks/useShowMore'
import { useVegetableName } from '@/hooks/useVegetableName'
import { usePublicStoreSettings } from '@/features/settings/hooks'
import { nextDelivery } from '@/features/settings/deliveryDay'
import { translateCategory } from '@/lib/i18nFormatters'
import { usePublicVegetables, useTrendingIds } from '../hooks'
import { useFavouritesStore } from '../favouritesStore'
import { friendsFor } from '../friends'
import { OpenVegetable } from '../openVegetable'
import { SHOP_GRID } from '../shopGrid'
import {
  filterVegetablesBySearch,
  sortPublicOptions,
  sortPublicVegetables,
  type ShopSortOption,
  isCheaperNow,
} from '../shopHelpers'
import { BUY_AGAIN, useShopPanel } from '../useShopPanel'
import { vegetableSlug } from '../vegetableImages'
import { ListToBasketDialog } from '../components/ListToBasketDialog'
import { ProductShelf } from '../components/ProductShelf'
import { ShopFeaturedCategories } from '../components/ShopFeaturedCategories'
import { ShopHero } from '../components/ShopHero'
import { ShopToolbar } from '../components/ShopToolbar'
import { ShopTrustFooter } from '../components/ShopTrustFooter'
import { TrendingSection } from '../components/TrendingSection'
import { VegetableCard } from '../components/VegetableCard'
import { VegetablePanel } from '../components/VegetablePanel'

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
  const addItem = useCartStore((s) => s.addItem)
  const replaceItems = useCartStore((s) => s.replaceItems)
  const favouriteIds = useFavouritesStore((s) => s.ids)

  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState<ShopSortOption>('name')
  const { key: visit, state: arrival } = useLocation()
  const wantsAgain = (arrival as typeof BUY_AGAIN | null)?.list === BUY_AGAIN.list
  const [category, setCategory] = useState<string>(wantsAgain ? BUY_AGAIN.list : 'ALL')
  const [inStockOnly, setInStockOnly] = useState(false)
  const [view, setView] = useState<ShopView>(savedView)
  const [saveBasketOpen, setSaveBasketOpen] = useState(false)
  const [listOpen, setListOpen] = useState(false)
  const [prunedNames, setPrunedNames] = useState<string[]>([])
  const panel = useShopPanel()
  const { open: openPanel, cart: isCartOpen } = panel
  const openVegetable = useCallback((id: number) => openPanel('veg', id), [openPanel])
  const openDish = useCallback((id: string) => openPanel('dish', id), [openPanel])
  /** From the Chef's menu or a recipe: back from the recipe of the same dish, or on to another dish. */
  const openDishPage = (id: string) => {
    if (id === panel.cook && panel.back) panel.back()
    else if (id === panel.cook) panel.swap('dish', id)
    else panel.goOn('dish', id)
  }

  const changeView = (next: ShopView) => {
    setView(next)
    try {
      localStorage.setItem(SHOP_VIEW_KEY, next)
    } catch {
      /* ignore */
    }
  }

  useEffect(() => {
    const onOpenCart = () => openPanel('cart')
    window.addEventListener('tazatokri:open-cart', onOpenCart)
    return () => window.removeEventListener('tazatokri:open-cart', onOpenCart)
  }, [openPanel])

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
  const boughtBefore = useMemo(
    () => buildUsualVegetables(pastOrders.data ?? [], vegetables, vegetables.length),
    [pastOrders.data, vegetables],
  )
  const usualVegetables = useMemo(() => boughtBefore.slice(0, 4), [boughtBefore])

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
      if (category === BUY_AGAIN.list) return boughtBefore.includes(v)
      return v.category === category
    })
    const matches = filterVegetablesBySearch(byCategoryAndStock, search)
    return sortPublicVegetables(matches, sortBy, (veg) => name(veg))
  }, [vegetables, category, favouriteIds, boughtBefore, inStockOnly, name, search, sortBy])

  const bySlugNow = useMemo(() => bySlug(vegetables), [vegetables])
  const dishes = useMemo(() => dishesOfTheDay(bySlugNow), [bySlugNow])
  const isSameDay = nextDelivery(settings).isToday

  const list = useShowMore(filtered, 24, `${category}|${inStockOnly}|${search}|${sortBy}|${view}`)
  const hasCatalogData = vegetables.length > 0
  const query = search.trim()
  /** Somebody who searches or filters wants the vegetables, not the welcome and the offers above them. */
  const onlyResults = query !== '' || category !== 'ALL' || inStockOnly
  /** The dishes somebody searched for, and what to cook with it when just one vegetable was found. */
  const foundDishes = useMemo(() => {
    if (query === '') return []
    const byName = findDishes(query, bySlugNow)
    if (filtered.length !== 1) return byName
    return [...new Set([...byName, ...dishesWith(vegetableSlug(filtered[0].nameEn), bySlugNow)])]
  }, [query, bySlugNow, filtered])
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

  const handleCheckout = () => {
    navigate(user ? '/shop/checkout' : '/login?next=%2Fshop%2Fcheckout')
  }

  const handleOpenSaveBasket = () => {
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
      addItem(cartItemOf(veg, defOpt))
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

  // "Buy again" and "Shop" in the bar at the bottom lead to this same page.
  const [seenVisit, setSeenVisit] = useState(visit)
  if (visit !== seenVisit) {
    setSeenVisit(visit)
    if (wantsAgain) {
      setSearch('')
      setCategory(BUY_AGAIN.list)
    } else if (category === BUY_AGAIN.list && !window.location.search) setCategory('ALL')
  }

  const listStart = useRef<HTMLElement>(null)
  const changeCategory = (next: string) => {
    setCategory(next)
    if (next === BUY_AGAIN.list) void navigate('/shop', { replace: true, state: BUY_AGAIN })
    else if (wantsAgain) void navigate('/shop', { replace: true })
    // "All" on the open page means: show me the list. The bar goes back to the start first, so this comes after it.
    if (next === 'ALL' && !onlyResults) {
      requestAnimationFrame(() => listStart.current?.scrollIntoView({ behavior: 'instant' }))
    }
  }

  const isFirstBuy = category === BUY_AGAIN.list && boughtBefore.length === 0
  const onlyDishesFound = filtered.length === 0 && foundDishes.length > 0
  const listTitle = query
    ? t('shop.resultsFor', { text: query })
    : category === 'FAVOURITES'
      ? t('shop.favourites')
      : category === 'CHEAPER'
        ? t('shop.cheaperNow')
        : category === BUY_AGAIN.list
          ? t('shop.buyAgain')
          : category !== 'ALL'
            ? translateCategory(category, t)
            : t('shop.catalogHeading')
  const ListHeading = onlyResults ? 'h1' : 'h2'

  /** Without a "usual" list the packs stand beside what is trending, so no half of the row stays empty. */
  const combosBeside = usualVegetables.length === 0
  const comboPacks = (
    <ShopCombosSection combos={publicCombos.data ?? []} usualVegetables={usualVegetables} />
  )

  const dishShelf = (onOpen: (id: string) => void) => (
    <DishShelf
      title={t(isSameDay ? 'dishes.today' : 'dishes.tomorrow')}
      subtitle={t('dishes.hint')}
      dishes={dishes}
      vegetables={bySlugNow}
      onOpen={onOpen}
      withStar
    />
  )

  return (
    <OpenVegetable value={openVegetable}>
      <PageShell className="space-y-6">
        <ShopToolbar
          search={search}
          onSearchChange={setSearch}
          category={category}
          onCategoryChange={changeCategory}
          inStockOnly={inStockOnly}
          onInStockOnlyChange={setInStockOnly}
          categories={categories}
          total={vegetables.length}
          favouritesCount={favouriteIds.length}
          cheaperCount={cheaperCount}
          againCount={boughtBefore.length}
        />

        {!settings.storeOpen && (
          <p
            role="status"
            className="bg-turmeric-light text-turmeric-foreground border-turmeric/40 rounded-xl border px-4 py-3 text-sm font-medium"
          >
            {t('shop.storePausedBanner')}
          </p>
        )}

        {!onlyResults && <RunningOrder orders={pastOrders.data ?? []} />}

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
                {/* Somebody who has bought here before starts with that; a new customer with an idea for dinner. */}
                {combosBeside && dishShelf(openDish)}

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

                {!combosBeside && dishShelf(openDish)}

                {user && <SavedBasketsSection compact />}

                {!combosBeside && comboPacks}

                <SeasonShelf vegetables={bySlugNow} />

                <HealthyTokri
                  vegetables={bySlugNow}
                  onOpenDish={openDish}
                  onOpenVegetable={openVegetable}
                />

                <ShopFeaturedCategories
                  categories={categories}
                  vegetables={vegetables}
                  onSelectCategory={openCategory}
                />
              </>
            )}

            <section ref={listStart} className="@container scroll-mt-46 space-y-3 xl:scroll-mt-32">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                <div className="flex min-w-0 items-baseline gap-2.5">
                  <ListHeading className="font-organic text-foreground min-w-0 text-2xl leading-tight font-semibold break-words">
                    {listTitle}
                  </ListHeading>
                  {hasCatalogData && !onlyDishesFound && (
                    <span
                      className="text-muted-foreground money-num shrink-0 text-sm"
                      role="status"
                    >
                      {t('shop.categoryCount', { count: filtered.length })}
                    </span>
                  )}
                </div>
                {filtered.length > 0 && (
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
                !onlyDishesFound && (
                  <EmptyState
                    icon={<Search className="size-8" aria-hidden />}
                    title={t(isFirstBuy ? 'shop.buyAgain' : 'common.noResults')}
                    description={t(isFirstBuy ? 'shop.buyAgainEmpty' : 'shop.noSearchMatchHint')}
                    actionLabel={t('shop.clearFilters')}
                    onAction={clearFilters}
                  />
                )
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

            <DishShelf
              title={t('dishes.found')}
              subtitle={t('dishes.hint')}
              dishes={foundDishes}
              vegetables={bySlugNow}
              onOpen={openDish}
            />
          </>
        )}

        {!onlyResults && !isOpening && (
          <ShetiToGhar vegetables={vegetables} onOpenVegetable={openVegetable} />
        )}
        <ShopTrustFooter />

        <CartBar onOpen={() => openPanel('cart')} hasNews={prunedNames.length > 0} />

        <VegetablePanel
          vegetable={vegetables.find((v) => String(v.id) === panel.veg)}
          vegetables={bySlugNow}
          onOpenDish={(id) => panel.swap('dish', id)}
          onClose={panel.close}
        />
        <ChefPanel
          page={panel.chef ? 'menu' : panel.cook ? 'recipe' : panel.dish ? 'dish' : null}
          dish={dishById(panel.cook ?? panel.dish)}
          vegetables={bySlugNow}
          isLoading={catalog.isPending}
          onOpenDish={openDishPage}
          onOpenRecipe={(id) => panel.goOn('cook', id)}
          onBack={panel.back}
          onClose={panel.close}
        />

        <CartDrawer
          open={isCartOpen}
          onOpenChange={(open) => !open && panel.close()}
          onCheckout={handleCheckout}
          onSaveAsBasket={handleOpenSaveBasket}
          onOpenList={hasCatalogData ? handleOpenList : undefined}
          whenEmpty={dishShelf((id) => panel.swap('dish', id))}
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
    </OpenVegetable>
  )
}
