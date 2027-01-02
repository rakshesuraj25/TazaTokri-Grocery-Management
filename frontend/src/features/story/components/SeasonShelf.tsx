import { useTranslation } from 'react-i18next'
import { ProductShelf } from '@/features/catalog/components/ProductShelf'
import type { VegetablesBySlug } from '@/features/dishes/dishPlan'
import { todayIST } from '@/lib/dates'
import { seasonOf, seasonVegetables } from '../season'

/** What grows best just now, with a memory that belongs to it. */
export function SeasonShelf({ vegetables }: { vegetables: VegetablesBySlug }) {
  const { t } = useTranslation()
  const day = todayIST()
  const grown = seasonVegetables(vegetables, day)
  if (grown.length === 0) return null
  return (
    <ProductShelf
      data-testid="season-shelf"
      title={t(`story.season.${seasonOf(day)}.title`)}
      subtitle={t(`story.season.${seasonOf(day)}.memory`)}
      vegetables={grown}
    />
  )
}
