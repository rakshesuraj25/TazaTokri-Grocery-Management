import { useTranslation } from 'react-i18next'
import { ChoiceCard } from '@/components/ChoiceCard'
import { cn } from '@/lib/utils'
import { DEFAULT_IF_UNAVAILABLE, type IfUnavailable } from '../types'

const CHOICES: IfUnavailable[] = ['REMOVE', 'CALL', 'REPLACE']

/** What to do when a vegetable is finished or not good enough. The same question in the cart and at checkout. */
export function IfUnavailableChoice({
  value,
  onChange,
  onlyChosen = false,
  className,
}: {
  /** Null until the customer has chosen. */
  value: IfUnavailable | null
  onChange: (value: IfUnavailable) => void
  /** Shows the answer without the other choices. */
  onlyChosen?: boolean
  className?: string
}) {
  const { t } = useTranslation()
  const chosen = value ?? DEFAULT_IF_UNAVAILABLE
  return (
    <div
      role="radiogroup"
      aria-label={t('ifUnavailable.title')}
      className={cn('grid grid-cols-1 gap-2', className)}
    >
      {(onlyChosen ? [chosen] : CHOICES).map((choice) => (
        <ChoiceCard key={choice} active={choice === chosen} onChoose={() => onChange(choice)}>
          <span className="min-w-0">
            <span className="block leading-snug font-semibold break-words">
              {t(`ifUnavailable.choice.${choice}`)}
            </span>
            <span className="text-muted-foreground block text-xs">
              {t(`ifUnavailable.hint.${choice}`)}
            </span>
          </span>
        </ChoiceCard>
      ))}
    </div>
  )
}
