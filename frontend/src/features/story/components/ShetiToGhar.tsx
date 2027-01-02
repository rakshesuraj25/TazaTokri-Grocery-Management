import { useTranslation } from 'react-i18next'
import { MapPin } from 'lucide-react'
import { WarliStep, type WarliStepKind } from '@/components/brand/WarliStep'
import type { PublicVegetable } from '@/features/catalog/types'
import { useVegetableName } from '@/hooks/useVegetableName'
import { withOrigin } from '../season'

const STEPS: readonly WarliStepKind[] = ['sheti', 'market', 'shop', 'ghar']

/**
 * The way a vegetable takes from the field to the kitchen, and the villages the shop knows of today. A village is only
 * named when the shop wrote it down.
 */
export function ShetiToGhar({
  vegetables,
  onOpenVegetable,
}: {
  vegetables: PublicVegetable[]
  onOpenVegetable: (id: number) => void
}) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const known = withOrigin(vegetables)

  return (
    <section
      data-testid="sheti-to-ghar"
      className="dark on-green bg-background text-foreground space-y-5 overflow-hidden rounded-2xl p-4 sm:p-6"
    >
      <div>
        <h2 className="font-display text-primary text-3xl leading-tight sm:text-4xl">
          {t('story.title')}
        </h2>
        <p className="text-foreground/85 max-w-prose text-sm sm:text-base">{t('story.intro')}</p>
      </div>
      <ol className="grid grid-cols-2 gap-x-4 gap-y-6 lg:grid-cols-4">
        {STEPS.map((step) => (
          <li key={step} className="min-w-0 space-y-2">
            <WarliStep kind={step} className="h-20 max-w-full sm:h-24" />
            <h3 className="text-base leading-snug font-bold">{t(`story.${step}.title`)}</h3>
            <p className="text-foreground/80 text-sm leading-snug">{t(`story.${step}.text`)}</p>
          </li>
        ))}
      </ol>
      {known.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-base font-bold">{t('story.knownTitle')}</h3>
          <ul className="flex flex-wrap gap-2">
            {known.map((v) => (
              <li key={v.id} className="max-w-full">
                <button
                  type="button"
                  onClick={() => onOpenVegetable(v.id)}
                  className="bg-secondary flex min-h-11 max-w-full items-center gap-2 rounded-lg px-3 py-1.5 text-left text-sm transition-[filter] hover:brightness-110"
                >
                  <MapPin className="text-primary size-4 shrink-0" aria-hidden />
                  <span className="min-w-0 break-words">
                    <b>{name(v)}</b> · {v.cameFrom}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
