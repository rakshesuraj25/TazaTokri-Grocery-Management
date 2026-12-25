import { useTranslation } from 'react-i18next'
import { ShoppingBasket } from 'lucide-react'
import { Panel } from '@/components/Panel'
import { useVegetableName } from '@/hooks/useVegetableName'
import { useBoughtTogetherPairs } from '@/features/report/hooks'

/**
 * Phase 5.3, owner: vegetables customers buy together most often, as ideas for combos. Counted from
 * delivered orders and counter bills; a pair seen fewer than 3 times is not shown.
 */
export function BoughtTogetherIdeas() {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const query = useBoughtTogetherPairs()
  if (!query.data) return null
  const { pairs, windowDays, basketsCounted } = query.data

  return (
    <Panel
      title={t('together.ideasTitle')}
      description={t('together.ideasHint', { days: windowDays, count: basketsCounted })}
      icon={<ShoppingBasket className="text-primary" aria-hidden />}
      className="xl:sticky xl:top-18"
      data-testid="together-ideas"
    >
      {pairs.length === 0 ? (
        <p className="text-muted-foreground text-sm" data-testid="together-ideas-empty">
          {t('together.ideasEmpty')}
        </p>
      ) : (
        <ol className="divide-border divide-y">
          {pairs.map((p) => (
            <li
              key={`${p.firstId}-${p.secondId}`}
              className="flex min-w-0 items-center justify-between gap-3 py-2 text-sm"
              data-testid={`together-pair-${p.firstId}-${p.secondId}`}
            >
              <span className="min-w-0 font-medium break-words">
                {name({ nameEn: p.firstEn, nameMr: p.firstMr, nameHi: p.firstHi })} +{' '}
                {name({ nameEn: p.secondEn, nameMr: p.secondMr, nameHi: p.secondHi })}
              </span>
              <span className="text-muted-foreground shrink-0 text-xs">
                {t('together.times', { count: p.together })}
              </span>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  )
}
