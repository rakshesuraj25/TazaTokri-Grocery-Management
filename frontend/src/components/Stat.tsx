import { Children, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { STAT_GRID_COLS } from './statGridCols'

export type StatTone = 'neutral' | 'positive' | 'warning' | 'danger'

const TONE_ACCENT: Record<StatTone, string> = {
  neutral: 'text-foreground',
  positive: 'text-primary',
  warning: 'text-turmeric-foreground',
  danger: 'text-tomato',
}

const TONE_EDGE: Record<StatTone, string> = {
  neutral: 'before:bg-border',
  positive: 'before:bg-primary',
  warning: 'before:bg-turmeric',
  danger: 'before:bg-tomato',
}

const ICON_BG: Record<StatTone, string> = {
  neutral: 'bg-muted text-muted-foreground',
  positive: 'bg-sage text-primary',
  warning: 'bg-turmeric-light text-turmeric-foreground',
  danger: 'bg-tomato-light text-tomato',
}

export interface StatProps {
  label: string
  /** One number, or several short ones (for example kg, bunch and pc), shown one below the other. */
  value: string | number | string[]
  hint?: ReactNode
  icon?: ReactNode
  tone?: StatTone
  active?: boolean
  onClick?: () => void
  /** Makes the whole card a link to the page with the details. */
  to?: string
  className?: string
}

/**
 * One key number in a frame. All cards in a StatGrid have the same height, and the number shrinks with
 * the card so large amounts stay on one line. Only cards that can be pressed react to the pointer.
 */
export function Stat({
  label,
  value,
  hint,
  icon,
  tone = 'neutral',
  active = false,
  onClick,
  to,
  className,
}: StatProps) {
  const pressable = Boolean(onClick || to)
  const frame = cn(
    'bg-card text-card-foreground border-border/80 @container relative flex h-full w-full overflow-hidden rounded-xl border text-left shadow-[var(--shadow-card)]',
    'before:absolute before:inset-y-3 before:left-0 before:w-1 before:rounded-r-full before:content-[""]',
    TONE_EDGE[tone],
    pressable && 'card-press',
    active && 'border-primary bg-sage/50 ring-primary/20 ring-2',
    className,
  )

  const several = Array.isArray(value)
  const content = (
    <div className="flex w-full min-w-0 flex-col gap-1 py-3 pr-3 pl-4 @[13rem]:py-3.5 @[13rem]:pr-4 @[13rem]:pl-5">
      <div className="flex min-h-9 items-start justify-between gap-2">
        <p className="text-muted-foreground line-clamp-2 min-w-0 self-center text-xs leading-snug font-semibold break-words">
          {label}
        </p>
        {icon && (
          <span
            aria-hidden
            className={cn(
              'hidden size-9 shrink-0 items-center justify-center rounded-lg @[10rem]:flex [&_svg]:size-4.5',
              ICON_BG[tone],
            )}
          >
            {icon}
          </span>
        )}
      </div>
      {several ? (
        <ul
          className={cn(
            'money-num font-display space-y-0.5 text-base leading-tight font-bold @[13rem]:text-lg',
            TONE_ACCENT[tone],
          )}
        >
          {value.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      ) : (
        <p
          className={cn(
            'money-num font-display text-lg leading-tight font-extrabold break-words @[11rem]:text-xl @[14rem]:text-2xl',
            TONE_ACCENT[tone],
          )}
        >
          {value}
        </p>
      )}
      {hint && (
        <div className={cn('text-muted-foreground text-xs leading-snug break-words', to && 'pr-5')}>
          {hint}
        </div>
      )}
      {to && (
        <ChevronRight
          className="text-muted-foreground/70 absolute right-3 bottom-3 size-4"
          aria-hidden
        />
      )}
    </div>
  )

  if (to) {
    return (
      <Link to={to} data-testid="stat-card" className={frame}>
        {content}
      </Link>
    )
  }
  if (onClick) {
    return (
      <button
        type="button"
        data-testid="stat-card"
        onClick={onClick}
        aria-pressed={active}
        className={frame}
      >
        {content}
      </button>
    )
  }
  return (
    <div data-testid="stat-card" className={frame}>
      {content}
    </div>
  )
}

/** Lines up Stat cards: same width, same height, and an odd last card fills the row on phones. */
export function StatGrid({ children, className }: { children: ReactNode; className?: string }) {
  const count = Children.toArray(children).length
  return (
    <div
      data-testid="stat-grid"
      className={cn(
        'grid gap-3 sm:auto-rows-fr',
        STAT_GRID_COLS[count] ?? 'grid-cols-2 md:grid-cols-3 xl:grid-cols-4',
        count > 1 && count % 2 === 1 && 'max-sm:[&>*:last-child]:col-span-2',
        className,
      )}
    >
      {children}
    </div>
  )
}
