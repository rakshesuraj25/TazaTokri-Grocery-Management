import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { ArrowLeft, ChevronRight } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { WeaveDivider } from '@/components/WeaveDivider'
import { cn } from '@/lib/utils'
import { useStaffSection } from '@/components/layout/staffChrome'

export interface PageBreadcrumb {
  label: string
  to?: string
}

export interface PageHeaderProps {
  title: string
  subtitle?: string
  /** A short line above the title, such as the greeting. */
  eyebrow?: ReactNode
  count?: number
  breadcrumbs?: PageBreadcrumb[]
  /** Shows an arrow before the title that leads to this page. */
  backTo?: string
  serif?: boolean
  weave?: boolean
  /** Links to sister pages: beside the title on a wide screen, below it on smaller ones. */
  tabs?: ReactNode
  actions?: ReactNode
  className?: string
}

/**
 * Unified top header primitive across Customer, Staff, Owner, and Delivery pages.
 */
export function PageHeader({
  title,
  subtitle,
  eyebrow,
  count,
  breadcrumbs,
  backTo,
  serif = false,
  weave = false,
  tabs,
  actions,
  className,
}: PageHeaderProps) {
  const { t } = useTranslation()
  const section = useStaffSection()
  const inStaff = section !== null
  const SectionIcon = section?.icon
  // "Orders › Orders" says nothing: a page named like its section needs no path.
  const path = breadcrumbs?.every(({ label }) => label === title) ? [] : (breadcrumbs ?? [])
  return (
    <header className={cn('space-y-3', className)}>
      {path.length > 0 && (
        <nav
          aria-label={t('common.breadcrumbAria')}
          className={cn(
            'text-muted-foreground flex flex-wrap items-center gap-1 text-xs font-medium',
            // Staff top bar shows "Group › Page" from the sm breakpoint up: show only one breadcrumb.
            inStaff && 'sm:hidden',
          )}
        >
          {path.map((crumb, index) => {
            const isLast = index === path.length - 1
            return (
              <span key={`${crumb.label}-${index}`} className="inline-flex items-center gap-1">
                {index > 0 && <ChevronRight className="size-3.5 opacity-60" aria-hidden />}
                {crumb.to && !isLast ? (
                  <Link to={crumb.to} className="hover:text-primary tap-area transition-colors">
                    {crumb.label}
                  </Link>
                ) : (
                  <span className={isLast ? 'text-foreground font-semibold' : undefined}>
                    {crumb.label}
                  </span>
                )}
              </span>
            )
          })}
        </nav>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="min-w-0 space-y-0.5">
          {eyebrow}
          <div className="flex flex-wrap items-center gap-2">
            {SectionIcon && !backTo && (
              <span
                aria-hidden
                className="bg-tone-light text-tone-ink ring-tone/30 flex size-9 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset print:hidden"
              >
                <SectionIcon className="size-5" />
              </span>
            )}
            {backTo && (
              <Link
                to={backTo}
                aria-label={t('common.back')}
                title={t('common.back')}
                className="touch-target text-muted-foreground hover:bg-secondary hover:text-foreground -my-1 -mr-1 -ml-2 inline-flex items-center justify-center rounded-lg transition-colors"
              >
                <ArrowLeft className="size-5" aria-hidden />
              </Link>
            )}
            <h1
              className={cn(
                'text-foreground leading-tight tracking-tight',
                inStaff
                  ? 'font-organic text-2xl font-semibold sm:text-[1.75rem]'
                  : cn(
                      'text-2xl',
                      serif ? 'font-organic font-semibold' : 'font-display font-extrabold',
                    ),
              )}
            >
              {title}
            </h1>
            {typeof count === 'number' && (
              <Badge variant="secondary" className="money-num rounded-full">
                {count}
              </Badge>
            )}
          </div>
          {subtitle && <p className="text-muted-foreground text-sm leading-relaxed">{subtitle}</p>}
        </div>
        {tabs && (
          <div className="order-last w-full min-w-0 xl:order-none xl:mr-auto xl:w-auto print:hidden">
            {tabs}
          </div>
        )}
        {/* Beside the title when there is room. What does not fit on a phone goes to the next row, never out of sight. */}
        {actions && (
          <div className="flex min-w-0 flex-wrap items-center gap-2 print:hidden max-sm:[&>:not([aria-label])]:grow">
            {actions}
          </div>
        )}
      </div>
      {weave ? <WeaveDivider /> : inStaff && <div aria-hidden className="gold-rule print:hidden" />}
    </header>
  )
}
