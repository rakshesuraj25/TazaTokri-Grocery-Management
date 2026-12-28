import { useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FilterChips } from '@/components/Filters'
import { Slider } from '@/components/Shelf'
import { VegetableImage } from '@/components/VegetableImage'
import { VegetableFriend } from '@/features/catalog/components/VegetableFriend'
import { sortPublicOptions } from '@/features/catalog/shopHelpers'
import type { PublicVegetable } from '@/features/catalog/types'
import { usePassingPhotos } from '@/features/catalog/usePassingPhotos'
import { useVegetableName } from '@/hooks/useVegetableName'
import { translatePackLabel } from '@/lib/i18nFormatters'
import { HEALTHY_KINDS, type Dish, type HealthyKind } from '../dishes'
import { healthyDishes, planDish, totalOf, type VegetablesBySlug } from '../dishPlan'
import { usePeople, useServings } from '../people'
import { SPROUT_SLUGS } from '../sprouts'
import { Bowl } from './Bowl'
import { DishPhoto } from './DishPhoto'

/** The bowls keep room at the sides, or their shadows would be cut off. */
const COLUMNS =
  'sm:-mx-3 sm:scroll-px-3 sm:px-3 auto-cols-[43%] @lg:auto-cols-[calc((100%-2.25rem)/4)] @4xl:auto-cols-[calc((100%-3rem)/5)] @min-[72rem]:auto-cols-[calc((100%-4.5rem)/7)]'

/**
 * Sprouts, salads, soups and juices have a corner of their own in the shop, in round bowls. Beside them a spinach lifts
 * its barbell.
 */
export function HealthyTokri({
  vegetables,
  onOpenDish,
  onOpenVegetable,
}: {
  vegetables: VegetablesBySlug
  onOpenDish: (id: string) => void
  onOpenVegetable: (id: number) => void
}) {
  const { t } = useTranslation()
  const [wanted, setWanted] = useState<HealthyKind | 'ALL'>('ALL')
  const dishes = useMemo(() => healthyDishes(vegetables), [vegetables])
  const sprouts = SPROUT_SLUGS.flatMap((slug) => {
    const veg = vegetables.get(slug)
    return veg?.inStock ? [veg] : []
  })
  const kinds = HEALTHY_KINDS.filter(
    (kind) =>
      dishes.some((dish) => dish.kind === kind) || (kind === 'SPROUTS' && sprouts.length > 0),
  )
  if (kinds.length === 0) return null

  const kind = wanted === 'ALL' || kinds.includes(wanted) ? wanted : 'ALL'
  const isShown = (of: string) => kind === 'ALL' || of === kind
  const bowls = [
    ...(isShown('SPROUTS')
      ? sprouts.map((veg, i) => (
          <SproutBowl key={veg.id} vegetable={veg} place={i} onOpen={onOpenVegetable} />
        ))
      : []),
    ...dishes
      .filter((dish) => isShown(dish.kind))
      .map((dish, i) => (
        <DishBowl
          key={dish.id}
          dish={dish}
          vegetables={vegetables}
          place={sprouts.length + i}
          onOpen={onOpenDish}
        />
      )),
  ]

  return (
    <section data-testid="healthy-tokri" className="@container">
      <div className="relative overflow-hidden rounded-3xl bg-linear-to-br from-[#d3ebc8] via-[#e8f4d8] to-[#fdf2c9] p-3 pt-4 shadow-[var(--shadow-card)] @2xl:p-5 @4xl:grid @4xl:grid-cols-[15.5rem_minmax(0,1fr)] @4xl:gap-6 dark:from-[#14361e] dark:via-[#1b3d22] dark:to-[#33380f]">
        <div className="mb-1 min-w-0 @4xl:mb-0 @4xl:flex @4xl:flex-col @4xl:justify-center @4xl:gap-4">
          <div className="flex items-center justify-between gap-2 @4xl:flex-col-reverse @4xl:items-start @4xl:gap-3">
            <div className="min-w-0">
              <h2 className="font-organic text-foreground text-2xl leading-tight font-semibold break-words @2xl:text-3xl">
                {t('healthy.title')}
              </h2>
              <p className="text-foreground/75 mt-1 text-sm">{t('healthy.hint')}</p>
            </div>
            <StrongSpinach className="mr-7 h-27 shrink-0 @4xl:mr-0 @4xl:ml-11 @4xl:h-38" />
          </div>
          <FilterChips
            value={kind}
            onChange={setWanted}
            label={t('healthy.title')}
            options={[
              { value: 'ALL', label: t('common.all') },
              ...kinds.map((k) => ({
                value: k,
                label: t(`healthy.kind.${k}`),
                testId: `healthy-${k}`,
              })),
            ]}
            className="mt-3 @4xl:mt-0 @4xl:flex-wrap"
          />
        </div>
        {/* Another choice starts at the first bowl again. */}
        <div className="@container min-w-0">
          <Slider key={kind} columns={COLUMNS} rolls="lemon">
            {bowls}
          </Slider>
        </div>
      </div>
    </section>
  )
}

function DishBowl({
  dish,
  vegetables,
  place,
  onOpen,
}: {
  dish: Dish
  vegetables: VegetablesBySlug
  place: number
  onOpen: (id: string) => void
}) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const people = usePeople((s) => s.people)
  const isPlain = usePeople((s) => s.plain)
  const lines = planDish(dish, useServings(), vegetables, isPlain).filter(
    (line) => !line.small && line.packs,
  )
  const slugs = lines.map((line) => line.slug)
  return (
    <Bowl
      name={name(dish)}
      hint={t('dishes.forPeople', { people })}
      price={totalOf(lines).toFixed(2)}
      slug={slugs[0]}
      place={place}
      isHot={!dish.cold}
      onOpen={() => onOpen(dish.id)}
      data-testid={`dish-${dish.id}`}
    >
      <DishPhoto dish={dish} slugs={slugs} />
    </Bowl>
  )
}

/** Sprouts themselves: they open like any other vegetable of the shop. */
function SproutBowl({
  vegetable,
  place,
  onOpen,
}: {
  vegetable: PublicVegetable
  place: number
  onOpen: (id: number) => void
}) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const packs = sortPublicOptions(vegetable.options)
  const pack = packs.find((option) => option.defaultOption) ?? packs[0]
  if (!pack?.price) return null
  return (
    <Bowl
      name={name(vegetable)}
      hint={translatePackLabel(pack.label, t)}
      price={String(pack.price)}
      place={place}
      onOpen={() => onOpen(vegetable.id)}
      data-testid={`sprouts-${vegetable.id}`}
    >
      <VegetableImage
        nameEn={vegetable.nameEn}
        nameMr={vegetable.nameMr}
        nameHi={vegetable.nameHi}
        imageUrl={vegetable.imageUrl}
        category={vegetable.category}
        alt=""
        size="card"
        shownWidth="12rem"
        className="rounded-none border-0"
      />
    </Bowl>
  )
}

function StrongSpinach({ className }: { className?: string }) {
  const place = useRef<HTMLSpanElement>(null)
  const [isUp, setIsUp] = useState(true)
  usePassingPhotos(place, () => setIsUp((up) => !up), 1500)
  return (
    <span ref={place} className={className}>
      <VegetableFriend slug="spinach" gesture={isUp ? 'lift' : 'lower'} className="h-full" />
    </span>
  )
}
