import type { ReactNode } from 'react'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { cn } from '@/lib/utils'

/** One line of a sum: what it is on the left, the amount on the right. Goes inside a <dl>. */
export function MoneyRow({
  label,
  value,
  total = false,
  action,
  className,
}: {
  label: string
  value: string | number
  /** The result line: bold, with a line above it. */
  total?: boolean
  /** Small button behind the amount. */
  action?: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'flex items-center justify-between gap-3',
        total && 'border-border/70 border-t pt-2 font-bold',
        className,
      )}
    >
      <dt className={cn('min-w-0 break-words', !total && !className && 'text-muted-foreground')}>
        {label}
      </dt>
      <dd className="flex shrink-0 items-center gap-2">
        <MoneyDisplay value={value} />
        {action}
      </dd>
    </div>
  )
}
