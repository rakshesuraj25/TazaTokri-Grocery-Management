import type { ReactNode } from 'react'
import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

/** One answer to a question, inside a `radiogroup`: green line and a filled dot when chosen. */
export function ChoiceCard({
  active,
  disabled,
  onChoose,
  children,
}: {
  active: boolean
  disabled?: boolean
  onChoose: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      disabled={disabled}
      onClick={onChoose}
      className={cn(
        'flex w-full items-start gap-3 rounded-lg border p-3 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50',
        active
          ? 'border-primary bg-primary/5 ring-primary ring-1'
          : 'border-border bg-card enabled:hover:border-primary/40 enabled:hover:bg-secondary/40',
      )}
    >
      <span
        aria-hidden
        className={cn(
          'mt-0.5 flex size-4.5 shrink-0 items-center justify-center rounded-full border',
          active ? 'border-primary bg-primary text-primary-foreground' : 'border-input',
        )}
      >
        {active && <Check className="size-3" />}
      </span>
      {children}
    </button>
  )
}
