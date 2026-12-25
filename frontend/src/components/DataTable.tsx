import type { ReactNode } from 'react'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'

export interface DataTableProps {
  children: ReactNode
  compact?: boolean
  className?: string
  /** True when a StickyBar sits above the table: the column names then stop below that bar. */
  belowStickyBar?: boolean
  /** Leaves out the card around the table, for a table that is already inside a card. */
  bare?: boolean
  /**
   * On a phone every row becomes a list item instead of a table that slides sideways. Give the cells
   * `data-label` (the column name), and `data-main` to the number that belongs next to the title.
   */
  stacked?: boolean
  'aria-label'?: string
}

/**
 * On a PC (xl) the page itself scrolls, so the column names can stay under the top bar (3.5rem), or under
 * the search bar below it (3.5rem + 3.75rem). On smaller screens a wide table scrolls sideways in its card
 * instead; a box that scrolls sideways cannot also have a heading that sticks to the window.
 */
const STICKY_HEAD =
  'xl:[&_thead_th]:sticky xl:[&_thead_th]:z-10 [&_thead_th]:bg-surface-subtle [&_thead_th]:shadow-[inset_0_-1px_0_var(--border)]'

/** Shared table surface: sideways scroll on phones, column names that stay in view on a PC. */
export function DataTable({
  children,
  compact = false,
  className,
  belowStickyBar = false,
  bare = false,
  stacked = false,
  'aria-label': ariaLabel,
}: DataTableProps) {
  const table = (
    <div className={cn('overflow-x-auto xl:overflow-visible', bare && className)}>
      <table
        aria-label={ariaLabel}
        className={cn(
          'w-full border-separate border-spacing-0 text-sm',
          !compact && (stacked ? 'md:min-w-[600px]' : 'min-w-[600px]'),
          stacked && 'stack-table',
          STICKY_HEAD,
          belowStickyBar ? 'xl:[&_thead_th]:top-[7.25rem]' : 'xl:[&_thead_th]:top-14',
          '[&_thead_th]:text-muted-foreground [&_thead_th]:px-3 [&_thead_th]:py-2.5 [&_thead_th]:text-xs [&_thead_th]:font-semibold [&_thead_th]:whitespace-nowrap',
          '[&_tbody_td]:border-border/70 [&_tbody_td]:border-b [&_tbody_td]:px-3 [&_tbody_td]:py-2.5 [&_tbody_tr:last-child_td]:border-b-0',
          '[&_tbody_tr]:hover:bg-surface-subtle/60 [&_tbody_tr]:transition-colors',
          !bare && '[&_thead_th:first-child]:rounded-tl-xl [&_thead_th:last-child]:rounded-tr-xl',
        )}
      >
        {children}
      </table>
    </div>
  )
  if (bare) return table
  return <Card className={cn('overflow-hidden xl:overflow-visible', className)}>{table}</Card>
}
