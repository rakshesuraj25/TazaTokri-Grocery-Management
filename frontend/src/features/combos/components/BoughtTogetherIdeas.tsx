import { useTranslation } from 'react-i18next'
import { Card } from '@/components/ui/card'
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
    <Card className="space-y-3 p-4" data-testid="together-ideas">
      <div>
        <h2 className="text-base font-semibold">{t('together.ideasTitle')}</h2>
        <p className="text-muted-foreground text-sm">
          {t('together.ideasHint', { days: windowDays, count: basketsCounted })}
        </p>
      </div>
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
    </Card>
  )
}
