import type { ReactNode } from 'react'
import { getCategoryTheme } from '@/lib/categoryTheme'
import { WeaveDivider } from '@/components/WeaveDivider'
import { cn } from '@/lib/utils'

export interface SectionHeaderProps {
  title: string
  category?: string | null
  subtitle?: string
  count?: number
  action?: ReactNode
  weave?: boolean
  className?: string
}

/**
 * The heading of a part of a page. The count beside it takes the colour of the category.
 */
export function SectionHeader({
  title,
  category,
  subtitle,
  count,
  action,
  weave = false,
  className,
}: SectionHeaderProps) {
  const theme = getCategoryTheme(category)

  return (
    <div
      data-testid="section-header"
      data-category-tone={theme.tone}
      className={cn('space-y-2', className)}
    >
      <div className="flex min-h-9 items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-foreground min-w-0 text-[1.375rem] leading-tight font-bold break-words sm:text-2xl">
                {title}
              </h2>
              {typeof count === 'number' && (
                <span
                  className={cn(
                    'money-num inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-semibold',
                    theme.washClass,
                    theme.textClass,
                  )}
                >
                  {count}
                </span>
              )}
            </div>
            {subtitle && <p className="text-muted-foreground text-sm">{subtitle}</p>}
          </div>
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      {weave && <WeaveDivider />}
    </div>
  )
}
