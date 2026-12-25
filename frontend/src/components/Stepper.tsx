import { Minus, Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'

const BUTTON =
  'inline-flex h-full w-10 shrink-0 items-center justify-center transition-colors disabled:cursor-not-allowed disabled:opacity-45 pointer-coarse:w-11'

/** Minus, the count and plus in one box. As high as a small button, so it can take the place of "Add". */
export function Stepper({
  count,
  onChange,
  canIncrease = true,
  className,
}: {
  count: number
  onChange: (count: number) => void
  canIncrease?: boolean
  className?: string
}) {
  const { t } = useTranslation()
  return (
    <div
      aria-live="polite"
      className={cn(
        'border-primary bg-primary/10 flex h-9 shrink-0 items-center justify-between overflow-hidden rounded-lg border pointer-coarse:h-11',
        className,
      )}
    >
      <button
        type="button"
        onClick={() => onChange(count - 1)}
        aria-label={t('common.decrease')}
        className={cn(BUTTON, 'text-primary hover:bg-primary/15')}
      >
        <Minus className="size-4" aria-hidden />
      </button>
      <span className="money-num text-foreground min-w-7 text-center text-sm font-bold">
        {count}
      </span>
      <button
        type="button"
        disabled={!canIncrease}
        onClick={() => {
          if (canIncrease) onChange(count + 1)
        }}
        aria-label={t('common.increase')}
        className={cn(BUTTON, 'bg-primary text-primary-foreground hover:bg-primary/90')}
      >
        <Plus className="size-4" aria-hidden />
      </button>
    </div>
  )
}
