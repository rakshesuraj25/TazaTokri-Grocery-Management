import type { CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { ShoppingBasket, Sparkles, Sun, TrendingDown } from 'lucide-react'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { FRIENDS } from '@/features/catalog/friends'
import { useVegetableName } from '@/hooks/useVegetableName'
import { cn } from '@/lib/utils'
import { dishSign, planDish, totalOf, type VegetablesBySlug } from '../dishPlan'
import type { Dish } from '../dishes'
import { usePeople, useServings } from '../people'
import { CookingFriends } from './CookingFriends'
import { DishPhoto } from './DishPhoto'
import { Steam } from './Steam'

const SIGN_ICON = {
  STAR: Sparkles,
  FESTIVAL: Sparkles,
  CHEAPER: TrendingDown,
  SEASON: Sun,
} as const

/** The vegetables of one card hop after each other, and one card starts after the other. */
const NEXT_VEGETABLE_S = 0.32
const NEXT_CARD_S = 1.9

/**
 * One dish, as on a menu: the photo fills the card, steam rises from what is hot, and its vegetables hop into it. Below
 * stand its name and what the vegetables cost today.
 */
export function DishCard({
  dish,
  vegetables,
  onOpen,
  place = 0,
  isStar = false,
}: {
  dish: Dish
  vegetables: VegetablesBySlug
  onOpen: (id: string) => void
  /** Where it stands on the shelf, from 0. */
  place?: number
  /** The dish of the day: twice as wide when there is room. */
  isStar?: boolean
}) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const people = usePeople((s) => s.people)
  const isPlain = usePeople((s) => s.plain)
  const lines = planDish(dish, useServings(), vegetables, isPlain).filter(
    (line) => !line.small && line.packs,
  )
  const slugs = lines.map((line) => line.slug)
  const sign = isStar ? 'STAR' : dishSign(dish, vegetables)
  const SignIcon = sign && SIGN_ICON[sign]

  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={() => onOpen(dish.id)}
      data-testid={`dish-${dish.id}`}
      className={cn(
        'group/dish relative isolate flex aspect-[4/5] w-full flex-col justify-end overflow-hidden rounded-2xl bg-[#26180d] text-left text-white shadow-[var(--shadow-card)] transition-[translate,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-[var(--shadow-floating)]',
        isStar && '@2xl:col-span-2 @2xl:aspect-auto @2xl:h-full',
      )}
    >
      <span aria-hidden className="absolute inset-0 -z-10 [content-visibility:auto]">
        <DishPhoto
          dish={dish}
          slugs={slugs}
          big={isStar}
          className="animate-simmer transition-[scale] duration-700 group-hover/dish:scale-108"
        />
        {!dish.cold && <Steam className="absolute top-[4%] left-[22%] h-[38%] w-[56%]" />}
        <span className="absolute inset-0 bg-linear-to-t from-[#1c1008] from-12% via-[#1c1008]/55 via-38% to-transparent to-64%" />
      </span>

      {SignIcon && (
        <span className="absolute top-2.5 left-0 z-10 flex items-center gap-1.5 rounded-r-full bg-amber-300 py-1 pr-3 pl-2.5 text-xs font-extrabold text-[#2a1a0e] shadow-md">
          <SignIcon className="size-3.5 shrink-0" aria-hidden />
          {t(`dishes.sign.${sign}`)}
        </span>
      )}

      {isStar && (
        <CookingFriends
          slugs={slugs.slice(0, 4)}
          className="absolute right-[3%] bottom-[2%] hidden h-[46%] w-[46%] @2xl:block"
        />
      )}

      <span className={cn('block w-full p-3', isStar && '@2xl:w-[54%] @2xl:p-4')}>
        <HoppingVegetables slugs={slugs} place={place} className={cn(isStar && '@2xl:hidden')} />
        <span
          className={cn(
            'font-organic line-clamp-2 text-lg leading-tight font-semibold break-words text-shadow-md',
            isStar && '@2xl:text-3xl',
          )}
        >
          {name(dish)}
        </span>
        <span className="mt-0.5 block text-xs text-white/85">
          {t('dishes.vegetables', { count: lines.length })} · {t('dishes.forPeople', { people })}
        </span>
        <span className="mt-2 flex items-center justify-between gap-2">
          <span className="price-tag bg-amber-300 py-1.5 pr-2.5 pl-4.5 leading-none text-[#2a1a0e]">
            <MoneyDisplay
              trimZeroPaise
              value={totalOf(lines).toFixed(2)}
              className={cn('font-display text-base font-extrabold', isStar && '@2xl:text-xl')}
            />
          </span>
          <span
            aria-hidden
            className="bg-primary text-primary-foreground flex size-10 shrink-0 items-center justify-center rounded-full shadow-md ring-2 ring-white/70 transition-transform duration-200 group-hover/dish:scale-112"
          >
            <ShoppingBasket className="size-5" />
          </span>
        </span>
      </span>
    </button>
  )
}

/** The vegetables stand above the name, and now and then they hop into the dish, one after the other. */
function HoppingVegetables({
  slugs,
  place,
  className,
}: {
  slugs: string[]
  place: number
  className?: string
}) {
  const own = slugs.filter((slug) => FRIENDS[slug])
  return (
    <span aria-hidden data-testid="dish-vegetables" className={cn('mb-1 flex h-9', className)}>
      {own.map((slug, i) => (
        <img
          key={slug}
          src={`/friends/${slug}.webp`}
          alt=""
          loading="lazy"
          decoding="async"
          className="animate-hop-in h-9 w-9 shrink-0 object-contain not-first:-ml-1.5"
          style={
            {
              animationDelay: `${1 + place * NEXT_CARD_S + i * NEXT_VEGETABLE_S}s`,
              '--dx': `${3.6 - i * 1.85}rem`,
            } as CSSProperties
          }
        />
      ))}
    </span>
  )
}
