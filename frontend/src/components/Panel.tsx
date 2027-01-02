import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Card } from '@/components/ui/card'
import type { StatTone } from '@/components/Stat'
import { cn } from '@/lib/utils'

export interface PanelProps {
  title: string
  icon?: ReactNode
  /** Link or button on the right of the title. */
  action?: ReactNode
  description?: string
  children?: ReactNode
  className?: string
  'data-testid'?: string
}

/** A titled card inside a page: one look for every block of content. */
export function Panel({
  title,
  icon,
  action,
  description,
  children,
  className,
  'data-testid': testId,
}: PanelProps) {
  return (
    <Card
      className={cn('flex min-w-0 flex-col gap-3.5 p-4 sm:p-5', className)}
      data-testid={testId}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="font-display flex min-w-0 items-center gap-2 text-xl leading-tight font-bold [&_svg]:size-4.5 [&_svg]:shrink-0">
            {icon}
            <span className="min-w-0 break-words">{title}</span>
          </h2>
          {description && <p className="text-muted-foreground mt-0.5 text-sm">{description}</p>}
        </div>
        {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
      </div>
      {children}
    </Card>
  )
}

const TILE_TONE: Record<StatTone, string> = {
  neutral: 'text-foreground',
  positive: 'text-primary',
  warning: 'text-turmeric-foreground',
  danger: 'text-tomato',
}

/** One small number inside a Panel. With `to` the whole tile opens the page with the details. */
export function Tile({
  label,
  value,
  tone = 'neutral',
  to,
}: {
  label: string
  value: string | number
  tone?: StatTone
  to?: string
}) {
  const content = (
    <>
      <span className="text-muted-foreground block text-xs leading-snug break-words">{label}</span>
      <span
        className={cn(
          'money-num font-display block text-sm font-bold @[6.75rem]:text-base',
          TILE_TONE[tone],
        )}
      >
        {value}
      </span>
    </>
  )
  const box =
    '@container flex flex-col bg-surface-subtle justify-between gap-1 rounded-lg border border-transparent p-3'
  return to ? (
    <Link
      to={to}
      className={cn(box, 'hover:bg-secondary hover:border-primary/40 transition-colors')}
    >
      {content}
    </Link>
  ) : (
    <div className={box}>{content}</div>
  )
}
