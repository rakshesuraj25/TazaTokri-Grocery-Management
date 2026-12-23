import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ClipboardList, LayoutGrid, List, Plus, Search, ShoppingBag, Sprout } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { EstimatedAmount } from '@/components/MoneyDisplay'
import { SectionHeader } from '@/components/SectionHeader'
import { ProductGridSkeleton } from '@/components/Skeletons'
import { useCartStore } from '@/features/cart/store'
import { pruneCartWithCatalog } from '@/features/cart/pruneCart'
import { CartDrawer } from '@/features/cart/components/CartDrawer'
import { useAuthStore } from '@/features/auth/store'
import { usePublicCombos } from '@/features/combos/hooks'
import { ShopCombosSection } from '@/features/combos/components/ShopCombosSection'
import { SaveCurrentBasketDialog } from '@/features/baskets/components/SaveCurrentBasketDialog'
import { SavedBasketsSection } from '@/features/baskets/components/SavedBasketsSection'
import { useCustomerOrders } from '@/features/orders/hooks'
import { buildUsualVegetables } from '@/features/orders/orderAgain'
import { useVegetableName } from '@/hooks/useVegetableName'
import { usePublicStoreSettings } from '@/features/settings/hooks'
import { estimateDeliveryFee } from '@/lib/businessRules'
import { addMoney, mulMoney, subMoney, sumMoney, formatPrice } from '@/lib/money'
import { usePublicVegetables } from '../hooks'
import { TrendingSection } from '../components/TrendingSection'
import { useFavouritesStore } from '../favouritesStore'
import {
  filterVegetablesBySearch,
  sortPublicOptions,
  sortPublicVegetables,
  type ShopSortOption,
} from '../shopHelpers'
import { VegetableCard } from '../components/VegetableCard'
import { ShopHero } from '../components/ShopHero'
import { ShopFeaturedCategories } from '../components/ShopFeaturedCategories'
import { ShopToolbar } from '../components/ShopToolbar'
import { ShopTrustFooter } from '../components/ShopTrustFooter'
import { ListToBasketDialog } from '../components/ListToBasketDialog'

const SHOP_VIEW_KEY = 'tazatokri-shop-view'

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
  const items = useCartStore((s) => s.items)
  const combos = useCartStore((s) => s.combos)
  const addItem = useCartStore((s) => s.addItem)
  const replaceItems = useCartStore((s) => s.replaceItems)
  const favouriteIds = useFavouritesStore((s) => s.ids)

  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState<ShopSortOption>('name')
  const [category, setCategory] = useState<string>('ALL')
  const [inStockOnly, setInStockOnly] = useState(false)
  const [cartOpen, setCartOpen] = useState(false)
  const [shopView, setShopView] = useState<'card' | 'row'>(() => {
    try {
      return localStorage.getItem(SHOP_VIEW_KEY) === 'row' ? 'row' : 'card'
    } catch {
      return 'card'
    }
  })
  const changeShopView = (next: 'card' | 'row') => {
    setShopView(next)
    try {
      localStorage.setItem(SHOP_VIEW_KEY, next)
    } catch {
      /* ignore */
    }
  }
  const [saveBasketOpen, setSaveBasketOpen] = useState(false)
  const [listOpen, setListOpen] = useState(false)
  const [prunedNames, setPrunedNames] = useState<string[]>([])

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

  const categories = useMemo(() => {
    const set = new Set<string>()
    for (const v of catalog.data ?? []) set.add(v.category)
    return ['ALL', ...Array.from(set)]
  }, [catalog.data])

  const usualVegetables = useMemo(
    () => buildUsualVegetables(pastOrders.data ?? [], catalog.data ?? [], 4),
    [pastOrders.data, catalog.data],
  )

  const filtered = useMemo(() => {
    const byCategoryAndStock = (catalog.data ?? []).filter((v) => {
      if (inStockOnly && !v.inStock) return false
      if (category === 'FAVOURITES' && !favouriteIds.includes(String(v.id))) return false
      if (category !== 'ALL' && category !== 'FAVOURITES' && v.category !== category) return false
      return true
    })
    const matches = filterVegetablesBySearch(byCategoryAndStock, search)
    return sortPublicVegetables(matches, sortBy, (veg) => name(veg))
  }, [catalog.data, category, favouriteIds, inStockOnly, name, search, sortBy])

  const itemsSubtotal = useMemo(
    () => sumMoney(items.map((i) => mulMoney(i.pricePerUnit, i.count))),
    [items],
  )
  const combosSubtotal = useMemo(
    () => sumMoney(combos.map((c) => mulMoney(c.sellingPrice, c.count))),
    [combos],
  )
  const subtotal = useMemo(
    () => addMoney(itemsSubtotal, combosSubtotal),
    [itemsSubtotal, combosSubtotal],
  )
  const estimatedTotal = useMemo(
    () => addMoney(subtotal, estimateDeliveryFee(subtotal, settings)),
    [subtotal, settings],
  )
  const totalCartLines =
    items.reduce((acc, i) => acc + i.count, 0) +
    combos.reduce((acc, c) => acc + c.count, 0)
  const hasCatalogData = (catalog.data ?? []).length > 0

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
    if (added > 0) {
      toast.success(
        t('orders.orderAgainAdded', { defaultValue: 'Added items to your cart' }),
      )
    }
  }

  return (
    <div className="space-y-7 px-3 py-4 pb-28 min-[390px]:px-4 sm:px-6 sm:py-6 lg:space-y-10 lg:px-8 lg:pb-12">
      {!settings.storeOpen && (
        <div
          role="status"
          className="bg-turmeric-light text-turmeric-foreground rounded-[12px] border border-amber-300/70 px-4 py-3 text-sm font-medium"
        >
          {t('shop.storePausedBanner', {
            defaultValue:
              'Store is currently paused for new online orders. You can still browse items; existing orders are unaffected.',
          })}
        </div>
      )}

      <div
        data-testid="shop-delivery-strip"
        className="bg-secondary/80 border-border/80 text-foreground flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-[13px] font-medium"
      >
        <span>
          {t('shop.deliveryStripSummary', {
            min: formatPrice(settings.minOrder),
            free: formatPrice(settings.freeDeliveryAbove),
            fee: formatPrice(settings.deliveryFee),
            defaultValue: `Min order ${formatPrice(settings.minOrder)} • Free delivery ≥ ${formatPrice(settings.freeDeliveryAbove)} (${formatPrice(settings.deliveryFee)} fee below)`,
          })}
        </span>
      </div>

      {hasCatalogData && (
        <button
          type="button"
          onClick={handleOpenList}
          data-testid="shop-list-open"
          className="border-primary/30 bg-primary/5 hover:bg-primary/10 flex min-h-12 w-full items-center gap-3 rounded-xl border border-dashed px-3.5 py-2.5 text-left"
        >
          <ClipboardList className="text-primary size-5 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold">{t('shopList.open')}</span>
            <span className="text-muted-foreground block text-xs">{t('shopList.openHint')}</span>
          </span>
        </button>
      )}

      <ShopToolbar
        search={search}
        onSearchChange={setSearch}
        sortBy={sortBy}
        onSortChange={setSortBy}
        category={category}
        onCategoryChange={setCategory}
        inStockOnly={inStockOnly}
        onInStockOnlyChange={setInStockOnly}
        categories={categories}
        favouritesCount={favouriteIds.length}
      />

      {usualVegetables.length > 0 && category === 'ALL' && !search.trim() && (
        <section className="space-y-3" data-testid="shop-your-usual-section">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <SectionHeader
              title={t('shop.yourUsual', { defaultValue: 'Your usual' })}
              count={usualVegetables.length}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAddAllUsuals}
              className="rounded-[10px]"
            >
              <Plus className="size-3.5" aria-hidden />
              {t('shop.addAllUsuals', { defaultValue: 'Add all usuals' })}
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 lg:gap-5">
            {usualVegetables.map((veg, idx) => (
              <VegetableCard key={`usual-${veg.id}`} vegetable={veg} priority={idx < 4} />
            ))}
          </div>
        </section>
      )}

      {category === 'ALL' && !search.trim() && <TrendingSection catalog={catalog.data ?? []} />}

      <ShopHero featuredVegetables={catalog.data ?? []} />

      {Boolean(user) && category === 'ALL' && !search.trim() && (
        <SavedBasketsSection compact />
      )}

      {category === 'ALL' && !search.trim() && (publicCombos.data ?? []).length > 0 && (
        <ShopCombosSection
          combos={publicCombos.data ?? []}
          usualVegetables={usualVegetables}
        />
      )}

      <ShopFeaturedCategories
        categories={categories}
        vegetables={catalog.data ?? []}
        selectedCategory={category}
        onSelectCategory={setCategory}
      />

      <div className="space-y-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-organic text-foreground text-[26px] font-normal sm:text-[32px]">
            {t('shop.catalogHeading', { defaultValue: 'Fresh Vegetables' })}
          </h2>
          {hasCatalogData && (
            <div className="flex items-center gap-2">
              <span className="text-brand-muted money-num text-xs font-medium">
                {filtered.length} {t('shop.itemsCountLabel', { defaultValue: 'items' })}
              </span>
              <div
                role="radiogroup"
                aria-label={t('shop.viewLabel')}
                className="border-border bg-card flex rounded-md border p-0.5"
              >
                {(
                  [
                    ['card', LayoutGrid, t('shop.viewCards')],
                    ['row', List, t('shop.viewList')],
                  ] as const
                ).map(([key, Icon, label]) => (
                  <button
                    key={key}
                    type="button"
                    role="radio"
                    aria-checked={shopView === key}
                    aria-label={label}
                    title={label}
                    data-testid={`shop-view-${key}`}
                    onClick={() => changeShopView(key)}
                    className={`inline-flex size-9 items-center justify-center rounded-sm transition-colors ${
                      shopView === key
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <Icon className="size-4" aria-hidden />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {catalog.isPending || catalog.isLoading ? (
          <ProductGridSkeleton count={8} />
        ) : catalog.isError ? (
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
            onAction={() => {
              setSearch('')
              setCategory('ALL')
              setInStockOnly(false)
            }}
          />
        ) : (
          <div
            id="shop-catalog"
            className={
              shopView === 'row'
                ? 'grid gap-2 lg:grid-cols-2'
                : 'grid grid-cols-2 gap-2.5 min-[390px]:gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 lg:gap-5'
            }
          >
            {filtered.map((veg, idx) => (
              <VegetableCard key={veg.id} vegetable={veg} priority={idx < 4} layout={shopView} />
            ))}
          </div>
        )}
      </div>

      <ShopTrustFooter />

      {/* Mobile sticky cart summary bar with free-delivery progress */}
      {(totalCartLines > 0 || prunedNames.length > 0) && (
        <div className="fixed inset-x-0 bottom-16 z-30 mx-auto max-w-xl px-4 lg:hidden">
          <div className="bg-primary text-primary-foreground rounded-[12px] p-2 shadow-lg">
            {subtotal.gt(0) && (
              <p className="px-2 pb-1 text-[11px] font-medium text-white/90">
                {subtotal.lt(settings.minOrder)
                  ? t('shop.minOrderHint', {
                      amount: formatPrice(subMoney(settings.minOrder, subtotal)),
                    })
                  : subtotal.lt(settings.freeDeliveryAbove)
                    ? t('shop.freeDeliveryHint', {
                        amount: formatPrice(subMoney(settings.freeDeliveryAbove, subtotal)),
                      })
                    : t('shop.freeDeliveryMet')}
              </p>
            )}
            <Button
              size="lg"
              className="bg-primary hover:bg-[#245C42] flex w-full items-center justify-between rounded-[10px] px-3"
              onClick={() => setCartOpen(true)}
            >
              <span className="inline-flex items-center gap-2">
                <ShoppingBag className="size-5" aria-hidden />
                {t('shop.viewCart')} ({totalCartLines})
              </span>
              <EstimatedAmount trimZeroPaise
                value={subtotal.gt(0) ? estimatedTotal.toFixed(2) : '0.00'}
                className="font-display text-base font-extrabold text-white [&_*]:text-white/90"
              />
            </Button>
          </div>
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

      <ListToBasketDialog open={listOpen} onOpenChange={setListOpen} catalog={catalog.data ?? []} />
      <SaveCurrentBasketDialog
        open={saveBasketOpen}
        items={items}
        onClose={() => setSaveBasketOpen(false)}
      />
    </div>
  )
}
