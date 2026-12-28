import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, ChevronRight, Minus, Plus, Search, ShoppingBasket, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { SidePanelBody, SidePanelFooter } from '@/components/SidePanel'
import { VegetableImage } from '@/components/VegetableImage'
import { ShareButton } from '@/features/catalog/components/ShareButton'
import { VegetableFriend } from '@/features/catalog/components/VegetableFriend'
import { filterVegetablesBySearch } from '@/features/catalog/shopHelpers'
import { useVegetableName } from '@/hooks/useVegetableName'
import { formatPrice } from '@/lib/money'
import { canBePlain, extraLine, type DishLine, type VegetablesBySlug } from '../dishPlan'
import type { Dish } from '../dishes'
import { usePeople } from '../people'
import type { DishBasketState } from '../useDishBasket'
import { usePackText } from '../usePackText'
import { CookingFriends } from './CookingFriends'
import { DishPhoto } from './DishPhoto'
import { KitchenChoice } from './KitchenChoice'
import { SproutsNote } from './SproutsNote'
import { Steam } from './Steam'
import { TILES, VegetableTile } from './VegetableTile'

/** So many can stand in front of the dish without pushing each other. */
const MOST_FRIENDS = 6

/** A dish and everything for it: for how many people, how much of what, and one button that puts it in the cart. */
export function DishPage({
  dish,
  vegetables,
  basket,
  onAdded,
  onCook,
}: {
  dish: Dish
  vegetables: VegetablesBySlug
  basket: DishBasketState
  onAdded: () => void
  /** To the recipe. */
  onCook: () => void
}) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const packText = usePackText()
  const people = usePeople((s) => s.people)
  const [isLooking, setIsLooking] = useState(false)
  const { chosen, others } = basket

  return (
    <>
      <SidePanelBody>
        <div data-dish className="relative isolate overflow-hidden rounded-2xl bg-[#26180d]">
          <span aria-hidden className="block aspect-[16/11] sm:aspect-[2/1]">
            <DishPhoto
              big
              dish={dish}
              slugs={chosen.map((line) => line.slug)}
              className="animate-simmer"
            />
          </span>
          {!dish.cold && <Steam className="absolute top-[2%] left-[24%] h-[42%] w-[52%]" />}
          <span
            aria-hidden
            className="absolute inset-x-0 bottom-0 h-1/2 bg-linear-to-t from-[#1c1008]/85 to-transparent"
          />
          <CookingFriends
            slugs={chosen.map((line) => line.slug).slice(0, MOST_FRIENDS)}
            labels={Object.fromEntries(
              chosen.map((line) => [line.slug, line.packs ? packText(line.packs) : '']),
            )}
            className="absolute inset-x-2 bottom-5 h-[46%]"
          />
          <ShareButton title={name(dish)} search={`?dish=${dish.id}`} />
        </div>

        <KitchenChoice canBePlain={canBePlain(dish)} />

        <button
          type="button"
          onClick={onCook}
          data-testid="chef-cook"
          className="group/chef relative isolate flex min-h-21 w-full items-center gap-2 overflow-hidden rounded-2xl bg-linear-to-r from-[#8c1d13] to-[#d1521b] py-2.5 pr-3 pl-25 text-left text-white shadow-[var(--shadow-card)] transition-shadow hover:shadow-[var(--shadow-floating)]"
        >
          <VegetableFriend
            slug="tomato"
            isChef
            gesture="wave"
            className="absolute bottom-0 left-1 -z-10 h-21"
          />
          <span className="min-w-0 flex-1">
            <span className="font-organic block text-lg leading-tight font-semibold">
              {t('chef.cookWith')}
            </span>
            <span className="mt-0.5 block text-sm text-white/90">
              {t('chef.cookHint', { people })}
            </span>
          </span>
          <ChevronRight
            className="size-6 shrink-0 transition-transform group-hover/chef:translate-x-1"
            aria-hidden
          />
        </button>

        <SproutsNote dish={dish} vegetables={vegetables} />

        {chosen.length > 0 && (
          <div className="space-y-2">
            <p className="text-muted-foreground text-sm">{t('dishes.usualAmounts', { people })}</p>
            <ul className="space-y-2">
              {chosen.map((line) => (
                <li key={line.slug}>
                  <ChosenVegetable line={line} basket={basket} />
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="space-y-2">
          <h3 className="text-sm font-semibold">{t('dishes.alsoNeeded')}</h3>
          <div className={TILES}>
            {others.map((line) => (
              <VegetableTile
                key={line.slug}
                line={line}
                isInCart={basket.isInCart(line)}
                onAdd={() => basket.choose(line.slug, true)}
              />
            ))}
            {!isLooking && (
              <button
                type="button"
                onClick={() => setIsLooking(true)}
                data-testid="more-vegetables"
                className="border-primary/50 bg-primary/5 text-primary hover:bg-primary/10 flex min-h-28 flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed p-2 text-center text-sm font-bold transition-colors"
              >
                <span aria-hidden className="flex">
                  {['carrot', 'brinjal', 'green-peas'].map((slug) => (
                    <img
                      key={slug}
                      src={`/friends/${slug}.webp`}
                      alt=""
                      loading="lazy"
                      className="size-9 object-contain not-first:-ml-3"
                    />
                  ))}
                </span>
                {t('dishes.more')}
              </button>
            )}
          </div>
        </div>

        {isLooking && (
          <MoreVegetables
            vegetables={vegetables}
            taken={[...chosen, ...others].map((line) => line.slug)}
            basket={basket}
          />
        )}
      </SidePanelBody>

      <SidePanelFooter>
        <Button
          size="lg"
          className="w-full"
          disabled={chosen.length === 0}
          onClick={() => {
            basket.addToCart()
            onAdded()
          }}
        >
          <ShoppingBasket aria-hidden />
          {t('dishes.add', { count: chosen.length, total: formatPrice(basket.total) })}
        </Button>
      </SidePanelFooter>
    </>
  )
}

const STEP_BUTTON =
  'text-primary hover:bg-primary/10 inline-flex size-11 shrink-0 items-center justify-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-35'

/** A vegetable that goes in the cart. A tap on it takes it out again, and minus and plus change how much it is. */
function ChosenVegetable({ line, basket }: { line: DishLine; basket: DishBasketState }) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const packText = usePackText()
  const { slug, veg, packs, total } = line
  if (!packs) return null
  const isLast = packs.count === 1
  return (
    <div className="border-primary/45 bg-primary/5 has-focus-visible:ring-ring flex min-h-16 items-center gap-1 rounded-xl border p-1.5 has-focus-visible:ring-2">
      <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
        <input
          type="checkbox"
          checked
          onChange={() => basket.choose(slug, false)}
          className="sr-only"
        />
        <span className="relative shrink-0">
          <VegetableImage
            nameEn={veg.nameEn}
            imageUrl={veg.imageUrl}
            category={veg.category}
            alt=""
            size="sm"
          />
          <span
            aria-hidden
            className="bg-primary text-primary-foreground border-card absolute -right-1.5 -bottom-1.5 flex size-5.5 items-center justify-center rounded-full border-2"
          >
            <Check className="size-3.5" strokeWidth={3} />
          </span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-sm leading-snug font-semibold break-words">
            {name(veg)}
          </span>
          <MoneyDisplay trimZeroPaise value={total} className="text-sm font-bold" />
          {basket.isInCart(line) && (
            <span className="text-primary block text-xs font-semibold">{t('shop.inCart')}</span>
          )}
        </span>
      </label>
      <div
        role="group"
        aria-label={name(veg)}
        className="bg-card border-primary/40 flex shrink-0 items-center rounded-full border"
      >
        <button
          type="button"
          className={STEP_BUTTON}
          onClick={() => basket.change(line, -1)}
          aria-label={`${t('common.decrease')}: ${name(veg)}`}
        >
          {isLast ? (
            <Trash2 className="size-4" aria-hidden />
          ) : (
            <Minus className="size-4" aria-hidden />
          )}
        </button>
        <output className="min-w-13 text-center text-sm leading-tight font-bold">
          {packText(packs)}
        </output>
        <button
          type="button"
          className={STEP_BUTTON}
          disabled={!basket.canChange(line, 1)}
          onClick={() => basket.change(line, 1)}
          aria-label={`${t('common.increase')}: ${name(veg)}`}
        >
          <Plus className="size-4" aria-hidden />
        </button>
      </div>
    </div>
  )
}

/** So many are shown before somebody asks for all of them. */
const FIRST_FEW = 12

/** Any other vegetable of the shop, to go into the same dish. */
function MoreVegetables({
  vegetables,
  taken,
  basket,
}: {
  vegetables: VegetablesBySlug
  taken: string[]
  basket: DishBasketState
}) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const [query, setQuery] = useState('')
  const [isAll, setIsAll] = useState(false)

  const slugOf = useMemo(
    () => new Map([...vegetables].map(([slug, veg]) => [veg.id, slug])),
    [vegetables],
  )
  const choice = filterVegetablesBySearch(
    [...vegetables.values()].filter((veg) => veg.inStock && !taken.includes(slugOf.get(veg.id)!)),
    query,
  )
    .sort((a, b) => name(a).localeCompare(name(b)))
    .map((veg) => extraLine(slugOf.get(veg.id)!, veg))
    .filter((line) => line.packs)
  const shown = isAll || query.trim() ? choice : choice.slice(0, FIRST_FEW)

  return (
    <section className="space-y-2" aria-label={t('dishes.more')}>
      <h3 className="text-sm font-semibold">{t('dishes.more')}</h3>
      <div className="relative">
        <Search
          className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4.5 -translate-y-1/2"
          aria-hidden
        />
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('shop.search')}
          aria-label={t('shop.search')}
          className="pl-10"
        />
      </div>
      {shown.length === 0 ? (
        <p className="text-muted-foreground py-3 text-center text-sm">{t('shop.noSearchMatch')}</p>
      ) : (
        <div className={TILES}>
          {shown.map((line) => (
            <VegetableTile
              key={line.slug}
              line={line}
              isInCart={basket.isInCart(line)}
              onAdd={() => basket.addExtra(line.slug)}
            />
          ))}
        </div>
      )}
      {shown.length < choice.length && (
        <Button type="button" variant="outline" className="w-full" onClick={() => setIsAll(true)}>
          {t('common.list.showAll', { count: choice.length })}
        </Button>
      )}
    </section>
  )
}
