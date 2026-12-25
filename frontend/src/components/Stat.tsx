import { Children, createContext, useContext, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import type { SectionTone } from '@/lib/sectionTone'
import { cn } from '@/lib/utils'
import { STAT_GRID_COLS } from './statGridCols'

export type StatTone = 'neutral' | 'positive' | 'warning' | 'danger'

/** Green, yellow and orange always mean good, watch out and act now. */
const MEANING: Record<Exclude<StatTone, 'neutral'>, SectionTone> = {
  positive: 'leaf',
  warning: 'turmeric',
  danger: 'tomato',
}

/** Cards without a meaning take turns through the other colours, so a row is easy to tell apart. */
const PLAIN_HUES: SectionTone[] = ['water', 'brinjal', 'soil']
const PlainHue = createContext<SectionTone>('water')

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
 * One key number: a low coloured card with the icon beside it. All cards in a StatGrid have the same
 * height, and the number shrinks with the card so large amounts stay on one line. Only cards that can
 * be pressed react to the pointer.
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
  const plainHue = useContext(PlainHue)
  const hue = tone === 'neutral' ? plainHue : MEANING[tone]
  const pressable = Boolean(onClick || to)
  const frame = cn(
    'bg-tone-light text-tone-ink border-tone/30 @container relative flex h-full w-full overflow-hidden rounded-xl border text-left',
    pressable && 'card-press',
    active && 'border-tone ring-tone/40 ring-2',
    className,
  )

  const several = Array.isArray(value)
  const content = (
    <div className="flex w-full min-w-0 items-center gap-3 px-3 py-2.5">
      {icon && (
        <span
          aria-hidden
          className="bg-card text-tone hidden size-9 shrink-0 items-center justify-center rounded-lg @[12.5rem]:flex [&_svg]:size-4.5"
        >
          {icon}
        </span>
      )}
      <div className={cn('min-w-0 flex-1', to && 'pr-4')}>
        <p className="line-clamp-2 text-xs leading-snug font-semibold break-words">
          {icon && (
            <span
              aria-hidden
              className="text-tone mr-1.5 inline-block align-[-0.15em] @[12.5rem]:hidden [&_svg]:size-3.5"
            >
              {icon}
            </span>
          )}
          {label}
        </p>
        {several ? (
          <ul className="money-num font-display text-foreground text-sm leading-tight font-bold @[13rem]:text-base">
            {value.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        ) : (
          <p className="money-num font-display text-foreground text-base leading-tight font-extrabold break-words @[10rem]:text-lg @[13rem]:text-xl">
            {value}
          </p>
        )}
        {hint && <div className="mt-0.5 text-xs leading-snug break-words">{hint}</div>}
      </div>
      {to && (
        <ChevronRight className="absolute top-1/2 right-2 size-4 -translate-y-1/2" aria-hidden />
      )}
    </div>
  )

  if (to) {
    return (
      <Link to={to} data-testid="stat-card" data-tone={hue} className={frame}>
        {content}
      </Link>
    )
  }
  if (onClick) {
    return (
      <button
        type="button"
        data-testid="stat-card"
        data-tone={hue}
        onClick={onClick}
        aria-pressed={active}
        className={frame}
      >
        {content}
      </button>
    )
  }
  return (
    <div data-testid="stat-card" data-tone={hue} className={frame}>
      {content}
    </div>
  )
}

/** Lines up Stat cards: same width, same height, and an odd last card fills the row on phones. */
export function StatGrid({ children, className }: { children: ReactNode; className?: string }) {
  const cards = Children.toArray(children)
  const count = cards.length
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
      {cards.map((card, i) => (
        <PlainHue.Provider key={i} value={PLAIN_HUES[i % PLAIN_HUES.length]}>
          {card}
        </PlainHue.Provider>
      ))}
    </div>
  )
}
