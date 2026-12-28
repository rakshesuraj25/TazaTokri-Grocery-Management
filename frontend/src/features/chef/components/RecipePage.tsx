import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Check,
  Clock,
  Coffee,
  Cookie,
  Flame,
  Milk,
  Play,
  ShoppingBasket,
  Soup,
  Users,
  Wheat,
  type LucideIcon,
} from 'lucide-react'
import { AiMark } from '@/components/AiMark'
import { Button } from '@/components/ui/button'
import { ErrorState } from '@/components/EmptyState'
import { SidePanelBody, SidePanelFooter } from '@/components/SidePanel'
import { Skeleton } from '@/components/ui/skeleton'
import { VegetableImage } from '@/components/VegetableImage'
import { useCartStore } from '@/features/cart/store'
import { ShareButton } from '@/features/catalog/components/ShareButton'
import { VegetableFriend } from '@/features/catalog/components/VegetableFriend'
import { DishPhoto } from '@/features/dishes/components/DishPhoto'
import { KitchenChoice } from '@/features/dishes/components/KitchenChoice'
import { SproutsNote } from '@/features/dishes/components/SproutsNote'
import { Steam } from '@/features/dishes/components/Steam'
import {
  canBePlain,
  dishById,
  isOnionOrGarlic,
  mainParts,
  type VegetablesBySlug,
} from '@/features/dishes/dishPlan'
import type { Dish, DishPart } from '@/features/dishes/dishes'
import { usePeople, useServings } from '@/features/dishes/people'
import type { DishBasketState } from '@/features/dishes/useDishBasket'
import { useVegetableName } from '@/hooks/useVegetableName'
import { cn } from '@/lib/utils'
import { useChefPage, useRecipeForYou } from '../hooks'
import { kitchenAmount, potFor, vegetableAmount } from '../kitchen'
import type { ChefPageDto, HomeLine, MenuLine, Recipe } from '../types'
import { ChefAtWork } from './ChefAtWork'
import { CookMode } from './CookMode'
import { DishTile } from './DishTile'
import { StepTimer } from './StepTimer'

/** A dish with one of these can be milder or hotter. */
const HOT_ITEMS = ['chilli-powder', 'pav-bhaji-masala', 'sambar-masala', 'pepper']
/** Nobody asks for a faster way when it takes no longer than this. */
const QUICK_ENOUGH = 15

interface RecipePageProps {
  dish: Dish
  vegetables: VegetablesBySlug
  basket: DishBasketState
  onOpenDish: (id: string) => void
}

/** How to cook a dish: written by the AI for this family, or taken from our own recipe book. */
export function RecipePage(props: RecipePageProps) {
  const { i18n } = useTranslation()
  const lang = (i18n.resolvedLanguage ?? i18n.language).split('-')[0]
  const page = useChefPage(props.dish.id, lang)
  if (page.isError) {
    return (
      <SidePanelBody>
        <ErrorState onRetry={() => void page.refetch()} />
      </SidePanelBody>
    )
  }
  if (!page.data) {
    return (
      <SidePanelBody>
        <Skeleton className="aspect-[16/9] w-full rounded-2xl" />
        <Skeleton className="h-28 w-full rounded-2xl" />
        <Skeleton className="h-60 w-full rounded-2xl" />
      </SidePanelBody>
    )
  }
  return <Written {...props} page={page.data} lang={lang} />
}

function Written({
  dish,
  vegetables,
  basket,
  onOpenDish,
  page,
  lang,
}: RecipePageProps & { page: ChefPageDto; lang: string }) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const { people, spice, plain, quick } = usePeople()
  const servings = useServings()
  const allParts = [...mainParts(dish), ...dish.small]

  const isHot =
    allParts.some(([slug]) => slug === 'green-chilli') ||
    page.home.some(({ item }) => HOT_ITEMS.includes(item))
  const isPlain = plain && canBePlain(dish)
  const isSlow = minutesOf(page.recipe) > QUICK_ENOUGH
  const wish = {
    dish: dish.id,
    lang,
    people: potFor(people),
    spice: isHot ? spice : ('MEDIUM' as const),
    plain: isPlain,
    quick: quick && isSlow,
  }
  const forYou = useRecipeForYou(wish, page.chefIsIn)
  /** Somebody did not want to wait for this one. */
  const [skipped, setSkipped] = useState('')
  const key = JSON.stringify(wish)
  const isWaiting = forYou.isFetching && !forYou.data && skipped !== key
  const isReady = skipped === key && Boolean(forYou.data?.ai)
  const recipe = forYou.data && skipped !== key ? forYou.data : page.recipe

  const [cookingFrom, setCookingFrom] = useState<number | null>(null)
  if (cookingFrom !== null) {
    return (
      <CookMode
        dish={dish}
        recipe={recipe}
        lang={lang}
        startAt={cookingFrom}
        onLeave={() => setCookingFrom(null)}
      />
    )
  }

  const used = allParts.filter((part) => !(isPlain && isOnionOrGarlic(part)))
  return (
    <>
      <SidePanelBody>
        <div className="relative isolate overflow-hidden rounded-2xl bg-[#26180d] text-white">
          <span aria-hidden className="block aspect-[16/9]">
            <DishPhoto
              big
              dish={dish}
              slugs={mainParts(dish).map(([slug]) => slug)}
              className="animate-simmer"
            />
          </span>
          {!dish.cold && <Steam className="absolute top-[4%] left-[24%] h-[46%] w-[52%]" />}
          <span
            aria-hidden
            className="absolute inset-x-0 bottom-0 h-1/2 bg-linear-to-t from-[#1c1008]/90 to-transparent"
          />
          <p className="absolute inset-x-3 bottom-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-semibold">
            <span className="flex items-center gap-1.5">
              <Clock className="size-4" aria-hidden />
              {t('chef.minutes', { count: minutesOf(recipe) })}
            </span>
            <span className="flex items-center gap-1.5">
              <Users className="size-4" aria-hidden />
              {t('dishes.forPeople', { people })}
            </span>
          </p>
          <ShareButton title={name(dish)} search={`?cook=${dish.id}`} />
        </div>

        <KitchenChoice canBePlain={canBePlain(dish)} withSpice={isHot} withHurry={isSlow} />

        <Ingredients parts={used} home={page.home} vegetables={vegetables} servings={servings} />
        <SproutsNote dish={dish} vegetables={vegetables} />

        <section className="space-y-2.5">
          <h3 className="font-organic text-xl font-semibold">{t('chef.steps')}</h3>
          {isWaiting ? (
            <div className="border-border bg-card rounded-2xl border p-3">
              <ChefAtWork slugs={used.map(([slug]) => slug)} people={people} />
              <Button
                type="button"
                variant="ghost"
                className="text-primary w-full"
                onClick={() => setSkipped(key)}
              >
                {t('chef.dontWait')}
              </Button>
            </div>
          ) : (
            <>
              {isReady ? (
                <button
                  type="button"
                  onClick={() => setSkipped('')}
                  className="border-primary bg-primary/8 text-primary flex min-h-11 w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-sm font-semibold"
                >
                  <AiMark size="sm" isAlive />
                  {t('chef.ready')}
                </button>
              ) : (
                <p className="text-muted-foreground flex items-start gap-2 text-xs">
                  {recipe.ai && <AiMark size="sm" />}
                  <span className={cn(recipe.ai && 'pt-0.5')}>
                    {t(recipe.ai ? 'chef.byAi' : 'chef.byUs')}
                  </span>
                </p>
              )}
              <ol className="space-y-2">
                {recipe.steps.map((step, i) => (
                  <li
                    key={i}
                    className="border-border bg-card flex gap-3 rounded-xl border p-3 text-[0.95rem] leading-relaxed"
                  >
                    <span
                      aria-hidden
                      className="bg-primary text-primary-foreground font-display flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-bold"
                    >
                      {i + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      {step.text}
                      <StepTimer dish={dish.id} step={i} minutes={step.minutes} />
                    </span>
                  </li>
                ))}
              </ol>
              <Tip text={recipe.tip} />
            </>
          )}
        </section>

        {!isWaiting && <Menu lines={recipe.menu} vegetables={vegetables} onOpenDish={onOpenDish} />}
        <Rescue />
      </SidePanelBody>

      <SidePanelFooter>
        <div className="flex gap-2">
          <Button
            type="button"
            size="lg"
            variant="outline"
            className="min-w-0 flex-1 px-2"
            onClick={() => onOpenDish(dish.id)}
          >
            <ShoppingBasket aria-hidden />
            <span className="truncate">
              {t(basket.chosen.length > 0 ? 'chef.getVegetables' : 'dishes.more')}
            </span>
          </Button>
          <Button
            type="button"
            size="lg"
            className="min-w-0 flex-1 px-2"
            disabled={isWaiting}
            onClick={() => setCookingFrom(0)}
          >
            <Play aria-hidden />
            <span className="truncate">{t('chef.start')}</span>
          </Button>
        </div>
      </SidePanelFooter>
    </>
  )
}

const minutesOf = (recipe: Recipe) => recipe.steps.reduce((sum, step) => sum + step.minutes, 0)

/** The vegetables with their photos, and what the cook has at home. A tap ticks off what lies ready. */
function Ingredients({
  parts,
  home,
  vegetables,
  servings,
}: {
  parts: readonly DishPart[]
  home: HomeLine[]
  vegetables: VegetablesBySlug
  servings: number
}) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const inCart = useCartStore((s) => s.items)
  /** Sprouts that the shop has not got stand in the list of the kitchen and in the note below. */
  const ours = parts.filter(([slug]) => vegetables.has(slug) || !slug.includes('sprout'))
  return (
    <section className="space-y-2.5">
      <h3 className="font-organic text-xl font-semibold">{t('chef.need')}</h3>
      <ul className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {ours.map((part) => {
          const [slug] = part
          const veg = vegetables.get(slug)
          const isSmall = !parts.slice(0, 4).includes(part) || part[1] <= 0.1
          const isBought = veg && inCart.some((item) => item.vegetableId === String(veg.id))
          return (
            <li key={slug} className="w-21 shrink-0 text-center">
              <span className="relative mx-auto block w-16">
                <VegetableImage
                  nameEn={veg?.nameEn ?? slug.replaceAll('-', ' ')}
                  imageUrl={veg?.imageUrl}
                  category={veg?.category}
                  alt=""
                  size="md"
                  className="rounded-full"
                />
                {isBought && (
                  <span
                    title={t('shop.inCart')}
                    className="bg-primary text-primary-foreground border-card absolute -right-0.5 bottom-0 flex size-5.5 items-center justify-center rounded-full border-2"
                  >
                    <Check className="size-3.5" strokeWidth={3} aria-hidden />
                    <span className="sr-only">{t('shop.inCart')}</span>
                  </span>
                )}
              </span>
              <span className="mt-1 line-clamp-2 text-xs leading-tight font-semibold break-words">
                {name(veg ?? { nameEn: slug.replaceAll('-', ' ') })}
              </span>
              <span className="text-muted-foreground block text-xs">
                {isSmall ? t('chef.toTaste') : vegetableAmount(part, veg, servings, t)}
              </span>
            </li>
          )
        })}
      </ul>
      <h4 className="text-sm font-semibold">{t('chef.fromHome')}</h4>
      <ul className="grid grid-cols-1 gap-x-4 min-[420px]:grid-cols-2">
        {home.map((line) => (
          <li key={line.item} className="border-border border-b">
            <label className="flex min-h-11 cursor-pointer items-center gap-2.5 py-1.5 text-sm">
              <input type="checkbox" className="peer accent-primary size-5 shrink-0" />
              <span className="min-w-0 flex-1 break-words peer-checked:line-through peer-checked:opacity-55">
                {line.name}
              </span>
              <span className="text-muted-foreground shrink-0 text-right">
                {kitchenAmount(line, servings, t) ?? t('chef.toTaste')}
              </span>
            </label>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Tip({ text }: { text: string }) {
  const { t } = useTranslation()
  return (
    <div className="flex items-end gap-1 pt-1">
      <VegetableFriend slug="tomato" isChef gesture="cheer" className="h-24 shrink-0" />
      <div className="bg-turmeric-light text-turmeric-foreground relative mb-3 flex-1 rounded-2xl rounded-bl-sm p-3 text-sm">
        <strong className="block font-bold">{t('chef.tip')}</strong>
        {text}
      </div>
    </div>
  )
}

const SIDE_ICONS: Record<string, LucideIcon> = {
  poli: Wheat,
  bhakri: Wheat,
  puri: Wheat,
  pav: Wheat,
  bread: Wheat,
  curd: Milk,
  buttermilk: Milk,
  papad: Cookie,
  pickle: Flame,
  thecha: Flame,
  tea: Coffee,
}

/** What makes it a full meal: bread or rice from the kitchen, and other dishes of ours. */
function Menu({
  lines,
  vegetables,
  onOpenDish,
}: {
  lines: MenuLine[]
  vegetables: VegetablesBySlug
  onOpenDish: (id: string) => void
}) {
  const { t } = useTranslation()
  const dishes = lines.flatMap((line) => {
    const dish = line.name === null ? dishById(line.id) : undefined
    return dish ? [{ dish, why: line.why }] : []
  })
  const sides = lines.filter((line) => line.name !== null)
  if (dishes.length + sides.length === 0) return null
  return (
    <section className="space-y-2.5" data-testid="chef-menu">
      <h3 className="font-organic text-xl font-semibold">{t('chef.menu')}</h3>
      {sides.length > 0 && (
        <ul className="space-y-2">
          {sides.map(({ id, name, why }) => {
            const Icon = SIDE_ICONS[id] ?? Soup
            return (
              <li
                key={id}
                className="bg-card border-border flex min-h-14 items-center gap-3 rounded-xl border px-3 py-2"
              >
                <span className="bg-turmeric-light text-turmeric-foreground flex size-10 shrink-0 items-center justify-center rounded-full">
                  <Icon className="size-5" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold">{name}</span>
                  {why && <span className="text-muted-foreground block text-sm">{why}</span>}
                </span>
              </li>
            )
          })}
        </ul>
      )}
      {dishes.length > 0 && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {dishes.map(({ dish, why }) => (
            <DishTile
              key={dish.id}
              dish={dish}
              vegetables={vegetables}
              note={why}
              onOpen={onOpenDish}
            />
          ))}
        </div>
      )}
    </section>
  )
}

const MISHAPS = ['salty', 'spicy', 'sour', 'thin', 'burnt'] as const

/** What every cook needs to know now and then. Our own words, so it is there without the AI too. */
function Rescue() {
  const { t } = useTranslation()
  const [open, setOpen] = useState<(typeof MISHAPS)[number] | null>(null)
  return (
    <section className="space-y-2.5">
      <h3 className="font-organic text-xl font-semibold">{t('chef.help')}</h3>
      <div className="flex flex-wrap gap-2">
        {MISHAPS.map((mishap) => (
          <button
            key={mishap}
            type="button"
            aria-expanded={open === mishap}
            onClick={() => setOpen(open === mishap ? null : mishap)}
            className={cn(
              'min-h-11 rounded-full border px-4 text-sm font-semibold transition-colors',
              open === mishap
                ? 'bg-turmeric-light text-turmeric-foreground border-turmeric'
                : 'bg-card border-border hover:border-primary/50',
            )}
          >
            {t(`chef.mishap.${mishap}.name`)}
          </button>
        ))}
      </div>
      {open && (
        <p
          role="status"
          className="bg-turmeric-light text-turmeric-foreground rounded-xl p-3 text-sm"
        >
          {t(`chef.mishap.${open}.cure`)}
        </p>
      )}
    </section>
  )
}
