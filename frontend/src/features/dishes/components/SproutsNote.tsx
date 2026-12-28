import { useTranslation } from 'react-i18next'
import { Sprout } from 'lucide-react'
import { useVegetableName } from '@/hooks/useVegetableName'
import type { VegetablesBySlug } from '../dishPlan'
import type { Dish } from '../dishes'
import { SPROUTS } from '../sprouts'

/** The dish needs sprouts that the shop has not got today: how to make them at home. */
export function SproutsNote({ dish, vegetables }: { dish: Dish; vegetables: VegetablesBySlug }) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const slug = dish.sprouts?.[0]
  if (!slug || vegetables.get(slug)?.inStock) return null
  return (
    <div className="bg-primary/8 border-primary/30 flex gap-2.5 rounded-xl border p-3 text-sm">
      <Sprout className="text-primary mt-0.5 size-5 shrink-0" aria-hidden />
      <p>
        <strong className="font-semibold">
          {t('healthy.alsoNeed', { name: name({ nameEn: SPROUTS[slug] }) })}
        </strong>{' '}
        <span className="text-muted-foreground">{t('healthy.howToSprout')}</span>
      </p>
    </div>
  )
}
