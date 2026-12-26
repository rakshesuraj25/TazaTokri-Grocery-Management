import { useTranslation } from 'react-i18next'
import { VegetablePicks } from '@/features/catalog/components/VegetablePicks'
import { useBoughtTogether, usePublicVegetables } from '@/features/catalog/hooks'
import { useCartStore } from '../store'

/**
 * Phase 5.3: "often bought together", for the vegetables in the basket or for the one that is asked for. Ids come
 * from the server; names and prices come from the catalog the shop already loaded, so a suggestion is never shown at
 * an old price.
 */
export function TogetherSuggestions({
  vegetableId,
  except = [],
}: {
  vegetableId?: number
  /** Already suggested somewhere else on the screen. */
  except?: number[]
}) {
  const { t } = useTranslation()
  const items = useCartStore((s) => s.items)
  const inCart = [...new Set(items.map((i) => Number(i.vegetableId)))].filter(Number.isFinite)
  const together = useBoughtTogether(vegetableId === undefined ? inCart : [vegetableId])
  const catalog = usePublicVegetables()

  const byId = new Map((catalog.data ?? []).map((v) => [v.id, v]))
  return (
    <VegetablePicks
      title={t('together.title')}
      vegetables={(together.data ?? []).flatMap((id) => {
        const veg = byId.get(id)
        return veg && !inCart.includes(id) && !except.includes(id) ? [veg] : []
      })}
      data-testid="together"
    />
  )
}
