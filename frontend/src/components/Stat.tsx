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
/** The card is a part of one low row on phones. */
const Slim = createContext(false)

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
 * One key number: a low white card with its icon in the colour of its meaning. All cards in a StatGrid have the same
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
  const isSlim = useContext(Slim)
  const hue = tone === 'neutral' ? plainHue : MEANING[tone]
  const pressable = Boolean(onClick || to)
  const frame = cn(
    'bg-card text-card-foreground dark:border-border @container relative flex h-full w-full overflow-hidden rounded-xl border border-transparent text-left shadow-[var(--shadow-card)]',
    pressable && 'card-press',
    active && 'border-tone ring-tone/40 ring-2',
    isSlim && 'max-sm:rounded-none max-sm:shadow-none',
    className,
  )

  const several = Array.isArray(value)
  const content = (
    <div
      className={cn(
        'flex w-full min-w-0 items-center gap-3 px-3.5 py-3',
        isSlim && 'max-sm:items-start max-sm:px-2 max-sm:py-2',
      )}
    >
      {icon && (
        <span
          aria-hidden
          className="bg-tone-light text-tone-ink hidden size-11 shrink-0 items-center justify-center rounded-full @[12.5rem]:flex [&_svg]:size-5"
        >
          {icon}
        </span>
      )}
      <div className={cn('min-w-0 flex-1', to && (isSlim ? 'sm:pr-4' : 'pr-4'))}>
        <p
          className={cn(
            'text-muted-foreground line-clamp-2 text-xs leading-snug font-semibold break-words',
            isSlim && 'max-sm:min-h-[2.1rem] max-sm:text-[11px] max-sm:leading-tight',
          )}
        >
          {icon && (
            <span
              aria-hidden
              className={cn(
                'text-tone-ink mr-1.5 inline-block align-[-0.15em] @[12.5rem]:hidden [&_svg]:size-3.5',
                isSlim && 'max-sm:hidden',
              )}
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
          <p
            className={cn(
              'money-num font-display text-foreground text-[clamp(1rem,11.5cqi,1.5rem)] leading-tight font-bold break-words @[12.5rem]:text-[clamp(1rem,8cqi,1.625rem)]',
              isSlim && 'max-sm:text-[clamp(0.8125rem,17cqi,1.125rem)]',
            )}
          >
            {isSlim && typeof value === 'string' && value.endsWith('.00') ? (
              // On phones the paise would push the amount onto a second line.
              <>
                {value.slice(0, -3)}
                <span className="max-sm:hidden">.00</span>
              </>
            ) : (
              value
            )}
          </p>
        )}
        {hint && (
          <div
            className={cn(
              'text-tone-ink text-xs leading-snug font-medium break-words',
              isSlim && 'max-sm:sr-only',
            )}
          >
            {hint}
          </div>
        )}
      </div>
      {to && (
        <ChevronRight
          className={cn(
            'text-muted-foreground absolute top-1/2 right-2.5 size-4 -translate-y-1/2',
            isSlim && 'max-sm:hidden',
          )}
          aria-hidden
        />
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

/**
 * Lines up Stat cards: same width, same height, and an odd last card fills the row on phones. With `isSlim` they are one
 * low row on phones, for pages where the list below is what people come for.
 */
export function StatGrid({
  children,
  isSlim = false,
  className,
}: {
  children: ReactNode
  isSlim?: boolean
  className?: string
}) {
  const cards = Children.toArray(children)
  const count = cards.length
  const grid = (
    <div
      data-testid="stat-grid"
      className={cn(
        'grid gap-3 sm:auto-rows-fr',
        STAT_GRID_COLS[count] ?? 'grid-cols-2 md:grid-cols-3 xl:grid-cols-4',
        isSlim
          ? 'max-sm:bg-card max-sm:divide-border max-sm:auto-cols-fr max-sm:grid-flow-col max-sm:grid-cols-none max-sm:gap-0 max-sm:divide-x max-sm:overflow-hidden max-sm:rounded-xl max-sm:shadow-[var(--shadow-card)]'
          : count > 1 && count % 2 === 1 && 'max-sm:[&>*:last-child]:col-span-2',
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
  return <Slim.Provider value={isSlim}>{grid}</Slim.Provider>
}
