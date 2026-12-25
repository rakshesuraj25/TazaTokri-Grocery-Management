import type { ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

/** One row of a settings list. Pressing it opens the form below, so a page is not a wall of forms. */
export function Disclosure({
  icon,
  title,
  hint,
  danger = false,
  children,
}: {
  icon: ReactNode
  title: string
  /** What is set now, or one line about what happens inside. */
  hint?: ReactNode
  danger?: boolean
  children: ReactNode
}) {
  return (
    <details className="group border-border/70 border-t first:border-t-0">
      <summary className="hover:bg-secondary/60 -mx-2 flex min-h-13 cursor-pointer list-none items-center gap-3 rounded-lg px-2 py-2 transition-colors [&::-webkit-details-marker]:hidden">
        <span
          aria-hidden
          className={cn(
            'flex size-9 shrink-0 items-center justify-center rounded-lg [&_svg]:size-4.5',
            danger ? 'bg-tomato-light text-tomato' : 'bg-sage text-primary',
          )}
        >
          {icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className={cn('block text-sm leading-snug font-semibold', danger && 'text-tomato')}>
            {title}
          </span>
          {hint && (
            <span className="text-muted-foreground block text-xs leading-snug break-words">
              {hint}
            </span>
          )}
        </span>
        <ChevronDown
          className="text-muted-foreground size-4 shrink-0 transition-transform group-open:rotate-180"
          aria-hidden
        />
      </summary>
      <div className="space-y-3 pt-2 pb-4">{children}</div>
    </details>
  )
}
