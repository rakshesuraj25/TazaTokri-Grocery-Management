import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { SectionHeader } from '@/components/SectionHeader'
import { VegetableImage } from '@/components/VegetableImage'
import { useVegetableName } from '@/hooks/useVegetableName'
import { translateCategory } from '@/lib/i18nFormatters'
import { cn } from '@/lib/utils'
import type { PublicVegetable } from '../types'

interface ShopFeaturedCategoriesProps {
  /** Category names as the server sends them. */
  categories: string[]
  vegetables: PublicVegetable[]
  onSelectCategory: (cat: string) => void
}

/** The photos move on this often. The tiles take turns, so something always moves but never everything at once. */
const STEP_MS = 1000

/**
 * The photos in the row, from the one that has just left (-1). One more than fits is there already, so it has loaded
 * before it comes into view; a phone, which shows one photo, does not load the others.
 */
const PLACES = [
  [-1, ''],
  [0, ''],
  [1, ''],
  [2, 'hidden @[6rem]:block'],
  [3, 'hidden @[12rem]:block'],
  [4, 'hidden @[18rem]:block'],
  [5, 'hidden @[24rem]:block'],
  [6, 'hidden @[30rem]:block'],
  [7, 'hidden @[36rem]:block'],
] as const

/** No tile is left alone on a line: a phone shows small tiles side by side, a PC one row. */
const TILE_COLS: Record<number, string> = {
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4 sm:grid-cols-2 lg:grid-cols-4',
  5: 'grid-cols-3 xl:grid-cols-5',
  6: 'grid-cols-3',
}

/** People who asked for less movement, or to save mobile data, see one photo that stays. */
function wantsStillPhotos(): boolean {
  if (typeof IntersectionObserver === 'undefined' || typeof window.matchMedia !== 'function')
    return true
  const network = (navigator as { connection?: { saveData?: boolean } }).connection
  return Boolean(network?.saveData) || window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * "Shop by category": one tile per category. Every vegetable of the category that is in stock passes by in it, round
 * and round. It waits while the tiles are off the screen or somebody is about to press one.
 */
export function ShopFeaturedCategories({
  categories,
  vegetables,
  onSelectCategory,
}: ShopFeaturedCategoriesProps) {
  const { t } = useTranslation()
  const section = useRef<HTMLElement>(null)
  const loaded = useRef(new Set<number>())
  const [turns, setTurns] = useState<Record<string, number>>({})

  const tiles = useMemo(
    () =>
      categories.flatMap((category) => {
        const items = vegetables.filter((v) => v.category === category)
        const inStock = items.filter((v) => v.inStock)
        const shown = inStock.length > 0 ? inStock : items
        return items.length > 0 ? [{ category, count: items.length, shown }] : []
      }),
    [categories, vegetables],
  )

  useEffect(() => {
    const el = section.current
    const moving = tiles.filter((tile) => tile.shown.length > 1)
    if (!el || moving.length === 0 || wantsStillPhotos()) return
    let onScreen = false
    let step = 0
    const watcher = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting
    })
    watcher.observe(el)
    const timer = setInterval(() => {
      if (!onScreen || document.hidden || el.matches(':hover, :focus-within')) return
      const { category, shown } = moving[step++ % moving.length]
      setTurns((now) => {
        const turn = (now[category] ?? 0) + 1
        // On a slow connection the photo stays until the next one is here.
        return loaded.current.has(shown[turn % shown.length].id)
          ? { ...now, [category]: turn }
          : now
      })
    }, STEP_MS)
    return () => {
      watcher.disconnect()
      clearInterval(timer)
    }
  }, [tiles])

  if (tiles.length < 2) return null

  return (
    <section ref={section} className="space-y-2.5">
      <SectionHeader title={t('shop.featuredCategories')} />
      <div
        className={cn(
          'grid gap-2.5 lg:gap-3',
          TILE_COLS[tiles.length] ?? 'grid-cols-4 sm:grid-cols-3 lg:grid-cols-4',
        )}
      >
        {tiles.map(({ category, count, shown }) => (
          <button
            key={category}
            type="button"
            onClick={() => onSelectCategory(category)}
            className="card-press bg-card border-border/80 flex min-w-0 flex-col gap-2 rounded-xl border p-2 text-left shadow-[var(--shadow-card)] lg:flex-row-reverse lg:items-center"
          >
            <PassingPhotos
              vegetables={shown}
              turn={turns[category] ?? 0}
              onLoaded={(id) => loaded.current.add(id)}
            />
            <span className="min-w-0 lg:w-32 lg:shrink-0 lg:pl-1">
              <span className="text-foreground block text-sm leading-snug font-semibold break-words lg:text-base">
                {translateCategory(category, t)}
              </span>
              <span className="text-muted-foreground money-num block text-xs lg:text-sm">
                {t('shop.categoryCount', { count })}
              </span>
            </span>
          </button>
        ))}
      </div>
    </section>
  )
}

interface PassingPhotosProps {
  vegetables: PublicVegetable[]
  /** How many photos have passed. */
  turn: number
  onLoaded: (id: number) => void
}

/** One photo on a phone, as many as fit on a wide screen. Every turn the row moves one photo to the left. */
function PassingPhotos({ vegetables, turn, onLoaded }: PassingPhotosProps) {
  const { name } = useVegetableName()

  return (
    <span
      aria-hidden
      className="@container relative block aspect-square min-w-0 overflow-hidden rounded-xl sm:aspect-auto sm:h-20 sm:mask-r-from-90% lg:h-24 lg:flex-1"
    >
      {PLACES.filter(([place]) => turn + place >= 0 && place < vegetables.length).map(
        ([place, fits]) => {
          const veg = vegetables[(turn + place) % vegetables.length]
          return (
            <span
              key={turn + place}
              data-testid={place === 0 ? 'category-photo' : undefined}
              className={cn(
                'absolute inset-y-0 left-0 w-full transition-transform duration-700 sm:w-20 lg:w-24',
                fits,
              )}
              style={{ transform: `translateX(calc((100% + 0.5rem) * ${place}))` }}
            >
              <VegetableImage
                nameEn={veg.nameEn}
                imageUrl={veg.imageUrl}
                category={veg.category}
                alt=""
                size="card"
                shownWidth="6.5rem"
                onStatusChange={() => onLoaded(veg.id)}
              />
              <span className="bg-card/90 text-foreground absolute inset-x-1 bottom-1 truncate rounded-md px-1 py-0.5 text-center text-xs leading-tight font-medium">
                {/* "Spinach (Palak)" does not fit on a small photo. */}
                {name(veg).replace(/\s*\(.*\)/, '')}
              </span>
            </span>
          )
        },
      )}
    </span>
  )
}
