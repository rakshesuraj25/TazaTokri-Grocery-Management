import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { SidePanel, SidePanelBody } from '@/components/SidePanel'
import { Skeleton } from '@/components/ui/skeleton'
import { DishPage } from '@/features/dishes/components/DishPage'
import type { VegetablesBySlug } from '@/features/dishes/dishPlan'
import type { Dish } from '@/features/dishes/dishes'
import { useDishBasket } from '@/features/dishes/useDishBasket'
import { useLast } from '@/hooks/useLast'
import { useVegetableName } from '@/hooks/useVegetableName'
import { ChefMenu } from './ChefMenu'
import { RecipePage } from './RecipePage'

interface ChefPanelProps {
  /** The Chef's menu, the vegetables of a dish, or its recipe; nothing closes the panel. */
  page: 'menu' | 'dish' | 'recipe' | null
  dish: Dish | undefined
  vegetables: VegetablesBySlug
  /** The vegetables are on their way: nobody can say yet what can be cooked. */
  isLoading?: boolean
  onOpenDish: (id: string) => void
  onOpenRecipe: (id: string) => void
  /** To the page before this one in the panel, if there was one. */
  onBack?: () => void
  onClose: () => void
}

/** TazaTokri Chef: choose a dish, take its vegetables, and cook it step by step. */
export function ChefPanel({
  page,
  dish,
  isLoading = false,
  onClose,
  onBack,
  ...pages
}: ChefPanelProps) {
  const { t } = useTranslation()
  const { name, subtitle } = useVegetableName()
  const isOpen = page === 'menu' || (page !== null && dish !== undefined)
  /** While the panel slides away it still shows what it showed. */
  const shown = useLast(useMemo(() => (isOpen ? { page, dish } : undefined), [isOpen, page, dish]))
  const { onOpenDish, onOpenRecipe, vegetables } = pages

  return (
    <SidePanel
      isWide
      open={isOpen}
      onOpenChange={(open) => !open && onClose()}
      title={shown?.dish ? name(shown.dish) : t('chef.name')}
      subtitle={
        !shown?.dish
          ? t('chef.menuHint')
          : shown.page === 'recipe'
            ? t('chef.name')
            : subtitle(shown.dish)
      }
      onBack={
        shown?.dish && shown.page === 'recipe'
          ? (onBack ?? (() => onOpenDish(shown.dish!.id)))
          : onBack
      }
      data-testid={shown?.page === 'menu' ? 'chef-panel' : 'dish-panel'}
    >
      {shown && isLoading ? (
        <Loading />
      ) : shown?.dish ? (
        <OneDish
          key={shown.dish.id}
          dish={shown.dish}
          isCooking={shown.page === 'recipe'}
          vegetables={vegetables}
          onOpenDish={onOpenDish}
          onOpenRecipe={onOpenRecipe}
          onClose={onClose}
        />
      ) : shown ? (
        <ChefMenu vegetables={vegetables} onOpenDish={onOpenDish} />
      ) : null}
    </SidePanel>
  )
}

function Loading() {
  const { t } = useTranslation()
  return (
    <SidePanelBody>
      <div role="status" aria-label={t('common.loading')} className="space-y-4">
        <Skeleton className="h-40 rounded-2xl" />
        <Skeleton className="h-11" />
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-36 rounded-2xl" />
          ))}
        </div>
      </div>
    </SidePanelBody>
  )
}

/** What somebody chose for a dish stays while they look at the recipe and come back. */
function OneDish({
  dish,
  isCooking,
  vegetables,
  onOpenDish,
  onOpenRecipe,
  onClose,
}: {
  dish: Dish
  isCooking: boolean
  vegetables: VegetablesBySlug
  onOpenDish: (id: string) => void
  onOpenRecipe: (id: string) => void
  onClose: () => void
}) {
  const basket = useDishBasket(dish, vegetables, () => onOpenRecipe(dish.id))
  return isCooking ? (
    <RecipePage dish={dish} vegetables={vegetables} basket={basket} onOpenDish={onOpenDish} />
  ) : (
    <DishPage
      dish={dish}
      vegetables={vegetables}
      basket={basket}
      onAdded={onClose}
      onCook={() => onOpenRecipe(dish.id)}
    />
  )
}
