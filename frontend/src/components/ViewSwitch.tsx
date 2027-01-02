import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

interface ViewSwitchProps<T extends string> {
  value: T
  onChange: (value: T) => void
  options: { value: T; label: string; icon: LucideIcon; testId?: string }[]
  /** Names the choice for screen readers. */
  label: string
  className?: string
}

/** Two or three icon buttons that change how the same list is drawn (cards, table, list). */
export function ViewSwitch<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
}: ViewSwitchProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn(
        'border-border bg-card inline-flex shrink-0 rounded-full border p-1 print:hidden',
        className,
      )}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          aria-label={option.label}
          title={option.label}
          data-testid={option.testId}
          onClick={() => onChange(option.value)}
          className={cn(
            'inline-flex size-8 items-center justify-center rounded-full transition-colors pointer-coarse:size-10',
            option.value === value
              ? 'bg-primary text-primary-foreground'
              : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
          )}
        >
          <option.icon className="size-4" aria-hidden />
        </button>
      ))}
    </div>
  )
}
