import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Dices, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { SidePanelBody } from '@/components/SidePanel'
import { useCartStore } from '@/features/cart/store'
import { VegetableFriend } from '@/features/catalog/components/VegetableFriend'
import { vegetableSlug } from '@/features/catalog/vegetableImages'
import {
  dishesFrom,
  dishesOfKinds,
  dishesOfTheDay,
  findDishes,
  maharashtrianDishes,
  type VegetablesBySlug,
} from '@/features/dishes/dishPlan'
import { HEALTHY_KINDS, type Dish } from '@/features/dishes/dishes'
import { cn } from '@/lib/utils'
import { DishTile } from './DishTile'

const GROUPS = ['CART', 'TODAY', 'MAHARASHTRA', 'BHAJI', 'RICE', 'SNACK', 'HEALTHY'] as const
type Group = (typeof GROUPS)[number]

/** Everything the Chef can cook with the vegetables that are in the shop today. */
export function ChefMenu({
  vegetables,
  onOpenDish,
}: {
  vegetables: VegetablesBySlug
  onOpenDish: (id: string) => void
}) {
  const { t } = useTranslation()
  const items = useCartStore((s) => s.items)
  const [query, setQuery] = useState('')

  const groups = useMemo((): Record<Group, Dish[]> => {
    const inCart = items.map((item) => vegetableSlug(item.nameEn))
    return {
      CART: dishesFrom(inCart, vegetables),
      TODAY: dishesOfTheDay(vegetables),
      MAHARASHTRA: maharashtrianDishes(vegetables),
      BHAJI: dishesOfKinds(['BHAJI'], vegetables),
      RICE: dishesOfKinds(['RICE'], vegetables),
      SNACK: dishesOfKinds(['SNACK'], vegetables),
      HEALTHY: dishesOfKinds(HEALTHY_KINDS, vegetables),
    }
  }, [items, vegetables])
  const open = GROUPS.filter((group) => groups[group].length > 0)
  const [wanted, setWanted] = useState<Group | null>(null)
  const group = wanted && open.includes(wanted) ? wanted : open[0]

  const isSearching = query.trim().length >= 3
  const dishes = isSearching ? findDishes(query, vegetables) : group ? groups[group] : []

  const surprise = () => {
    const all = open.flatMap((g) => groups[g])
    onOpenDish(all[Math.floor(Math.random() * all.length)].id)
  }

  return (
    <SidePanelBody>
      <div className="relative isolate flex min-h-40 flex-col items-start justify-center overflow-hidden rounded-2xl bg-linear-to-br from-[#8c1d13] to-[#d1521b] p-4 text-white">
        <VegetableFriend
          slug="tomato"
          isChef
          gesture="wave"
          className="absolute right-1 bottom-1 -z-10 h-36"
        />
        <p className="font-organic mr-28 text-2xl leading-tight font-semibold">{t('chef.hello')}</p>
        <Button
          type="button"
          onClick={surprise}
          disabled={open.length === 0}
          className="mt-4 bg-amber-300 text-[#2a1a0e] hover:bg-amber-200"
        >
          <Dices aria-hidden />
          {t('chef.surprise')}
        </Button>
      </div>

      <div className="relative">
        <Search
          className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4.5 -translate-y-1/2"
          aria-hidden
        />
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('chef.search')}
          aria-label={t('chef.search')}
          className="pl-10"
        />
      </div>

      {!isSearching && (
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
          {open.map((g) => (
            <button
              key={g}
              type="button"
              aria-pressed={g === group}
              onClick={() => setWanted(g)}
              className={cn(
                'min-h-11 shrink-0 rounded-full border px-4 text-sm font-semibold transition-colors',
                g === group
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-card border-border hover:border-primary/50',
              )}
            >
              {t(
                g === 'TODAY'
                  ? 'common.today'
                  : g === 'HEALTHY'
                    ? 'healthy.title'
                    : `chef.group.${g}`,
              )}
            </button>
          ))}
        </div>
      )}

      {dishes.length === 0 ? (
        <p className="text-muted-foreground py-6 text-center text-sm">{t('chef.noDish')}</p>
      ) : (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {dishes.map((dish) => (
            <DishTile key={dish.id} dish={dish} vegetables={vegetables} onOpen={onOpenDish} />
          ))}
        </div>
      )}
    </SidePanelBody>
  )
}
