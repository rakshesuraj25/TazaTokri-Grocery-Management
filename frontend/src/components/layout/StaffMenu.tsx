import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ChevronDown, CornerDownLeft, Search, X } from 'lucide-react'
import { preloadStaffPage } from '@/app/staffPages'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useWaitingWork } from '@/features/orders/waitingWork'
import { cn } from '@/lib/utils'
import { findOpenPage, searchStaffPages, useStaffNav, type StaffPage } from './staffNav'

interface StaffMenuProps {
  /** Icons only (narrow side menu). */
  collapsed?: boolean
  /** Called when the search icon is pressed while the menu is narrow. */
  onExpand?: () => void
  /** Called after a page is chosen, so the phone menu can close. */
  onNavigate?: () => void
  /** Each new number puts the cursor in the search box (Ctrl+K). */
  focusRequest?: number
  className?: string
}

const FOLDED_KEY = 'tazatokri.menu.folded'

function readFolded(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(FOLDED_KEY) ?? '[]')
    return Array.isArray(saved) ? saved.filter((id) => typeof id === 'string') : []
  } catch {
    return []
  }
}

const ROW =
  'flex min-h-9 items-center rounded-lg text-sm font-medium outline-offset-[-2px] transition-colors duration-150 pointer-coarse:min-h-11'

/** How much work waits on a page. */
function WaitingCount({ count, className }: { count: number; className?: string }) {
  const { t } = useTranslation()
  if (count === 0) return null
  return (
    <span
      data-testid="waiting-count"
      className={cn(
        'bg-tomato text-primary-foreground money-num flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1 text-[11px] leading-none font-bold',
        className,
      )}
    >
      <span aria-hidden>{count > 99 ? '99+' : count}</span>
      <span className="sr-only">, {t('staff.waiting.count', { count })}</span>
    </span>
  )
}

/** The staff menu with its search box. Used by the side menu and by the phone menu. */
export function StaffMenu({
  collapsed = false,
  onExpand,
  onNavigate,
  focusRequest = 0,
  className,
}: StaffMenuProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { groups, pages } = useStaffNav()
  const [query, setQuery] = useState('')
  // Sections this person folded away; remembered on this device.
  const [folded, setFolded] = useState<string[]>(readFolded)
  const inputRef = useRef<HTMLInputElement>(null)
  const hitRefs = useRef<(HTMLAnchorElement | null)[]>([])
  const openLineRef = useRef<HTMLAnchorElement>(null)

  const openLine = findOpenPage(pages, pathname)?.under
  const waiting = useWaitingWork()
  const waitingAt = (some: StaffPage[]) =>
    waiting.reduce((sum, work) => (some.some((p) => p.to === work.to) ? sum + work.count : sum), 0)
  const searching = !collapsed && query.trim() !== ''
  const hits = searching ? searchStaffPages(pages, query) : []

  useEffect(() => {
    if (focusRequest > 0) inputRef.current?.focus()
  }, [focusRequest])

  // Keep the open page's line in view inside the menu's own scroll area.
  useEffect(() => {
    openLineRef.current?.scrollIntoView?.({ block: 'nearest' })
  }, [openLine])

  const toggleFold = (id: string) => {
    const next = folded.includes(id) ? folded.filter((other) => other !== id) : [...folded, id]
    setFolded(next)
    try {
      localStorage.setItem(FOLDED_KEY, JSON.stringify(next))
    } catch {
      /* private mode: folded for this visit only */
    }
  }

  const finish = () => {
    setQuery('')
    onNavigate?.()
  }

  const onInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' && hits[0]) {
      event.preventDefault()
      navigate(hits[0].to)
      finish()
    } else if (event.key === 'ArrowDown' && hits.length > 0) {
      event.preventDefault()
      hitRefs.current[0]?.focus()
    } else if (event.key === 'Escape' && query) {
      event.preventDefault()
      event.stopPropagation()
      setQuery('')
    }
  }

  const onHitKeyDown = (event: KeyboardEvent, index: number) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      hitRefs.current[Math.min(index + 1, hits.length - 1)]?.focus()
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      if (index === 0) inputRef.current?.focus()
      else hitRefs.current[index - 1]?.focus()
    }
  }

  const renderLine = (page: StaffPage) => {
    const Icon = page.icon
    const isOpen = page.to === openLine
    const line = (
      <Link
        key={page.to}
        ref={isOpen ? openLineRef : undefined}
        to={page.to}
        onClick={finish}
        onPointerEnter={() => preloadStaffPage(page.to)}
        onFocus={() => preloadStaffPage(page.to)}
        aria-current={isOpen ? 'page' : undefined}
        aria-label={collapsed ? page.label : undefined}
        className={cn(
          ROW,
          collapsed ? 'relative justify-center' : 'gap-3 px-3',
          isOpen
            ? 'bg-tone-ink text-card dark:bg-tone/20 dark:text-tone-ink dark:ring-tone/50 font-bold dark:ring-1 dark:ring-inset'
            : 'text-foreground/80 hover:bg-tone-light hover:text-tone-ink',
        )}
      >
        <Icon className="size-4.5 shrink-0" aria-hidden />
        {!collapsed && <span className="min-w-0 flex-1 truncate">{page.label}</span>}
        <WaitingCount
          count={waitingAt([page])}
          className={collapsed ? 'absolute top-0.5 right-0.5 h-4 min-w-4 text-[10px]' : undefined}
        />
      </Link>
    )
    if (!collapsed) return line
    return (
      <Tooltip key={page.to}>
        <TooltipTrigger asChild>{line}</TooltipTrigger>
        <TooltipContent side="right">{page.label}</TooltipContent>
      </Tooltip>
    )
  }

  return (
    <div className={cn('flex min-h-0 flex-1 flex-col', className)}>
      <div className={cn('shrink-0 pt-3 pb-2', collapsed ? 'px-2' : 'px-3')}>
        {collapsed ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={onExpand}
                aria-label={t('staff.menu.search')}
                className={cn(
                  ROW,
                  'border-border text-muted-foreground hover:bg-secondary hover:text-primary w-full justify-center border',
                )}
              >
                <Search className="size-4" aria-hidden />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">{t('staff.menu.search')}</TooltipContent>
          </Tooltip>
        ) : (
          <div className="relative">
            <Search
              className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
              aria-hidden
            />
            <input
              ref={inputRef}
              type="text"
              inputMode="search"
              enterKeyHint="go"
              autoComplete="off"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={onInputKeyDown}
              placeholder={t('staff.menu.search')}
              aria-label={t('staff.menu.search')}
              data-testid="menu-search"
              className="border-input bg-background placeholder:text-muted-foreground hover:border-primary/40 focus-visible:border-primary focus-visible:ring-ring/25 h-10 w-full rounded-lg border pr-9 pl-9 text-base transition-colors focus-visible:ring-3 focus-visible:outline-none sm:text-sm pointer-coarse:h-11"
            />
            {query ? (
              <button
                type="button"
                onClick={() => {
                  setQuery('')
                  inputRef.current?.focus()
                }}
                aria-label={t('common.clear')}
                className="text-muted-foreground hover:text-foreground absolute inset-y-0 right-0 flex w-9 items-center justify-center rounded-lg"
              >
                <X className="size-4" aria-hidden />
              </button>
            ) : (
              <kbd
                aria-hidden
                className="border-border text-muted-foreground pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 rounded border px-1.5 py-0.5 font-sans text-[10px] font-semibold pointer-coarse:hidden"
              >
                Ctrl K
              </kbd>
            )}
          </div>
        )}
      </div>

      <nav
        aria-label={t('app.staffArea')}
        className={cn(
          'min-h-0 flex-1 overflow-y-auto overscroll-contain pb-3',
          collapsed ? 'px-2' : 'px-3',
        )}
      >
        {searching ? (
          <div className="space-y-0.5" data-testid="menu-search-results">
            {hits.map((page, index) => {
              const Icon = page.icon
              return (
                <Link
                  key={page.to}
                  ref={(el) => {
                    hitRefs.current[index] = el
                  }}
                  to={page.to}
                  onClick={finish}
                  onKeyDown={(event) => onHitKeyDown(event, index)}
                  onPointerEnter={() => preloadStaffPage(page.to)}
                  className={cn(
                    ROW,
                    'text-foreground hover:bg-secondary hover:text-primary gap-3 px-3',
                    index === 0 && 'bg-secondary/70',
                  )}
                >
                  <Icon className="text-muted-foreground size-4.5 shrink-0" aria-hidden />
                  <span className="min-w-0 flex-1 truncate">{page.label}</span>
                  {index === 0 ? (
                    <CornerDownLeft
                      className="text-muted-foreground size-3.5 shrink-0"
                      aria-hidden
                    />
                  ) : (
                    <span className="text-muted-foreground shrink-0 text-[11px]">{page.group}</span>
                  )}
                </Link>
              )
            })}
            <p
              role="status"
              className={cn(
                'text-muted-foreground px-3 py-2 text-sm',
                hits.length > 0 && 'sr-only',
              )}
            >
              {hits.length > 0
                ? t('staff.menu.found', { count: hits.length })
                : t('staff.menu.noMatch')}
            </p>
          </div>
        ) : (
          groups.map((group) => {
            const Icon = group.icon
            if (collapsed)
              return (
                <div
                  key={group.id}
                  data-tone={group.tone}
                  className="bg-tone-light/60 mt-1.5 space-y-0.5 rounded-lg first:mt-0"
                >
                  {group.pages.map(renderLine)}
                </div>
              )
            const isFolded = folded.includes(group.id)
            // A folded section still shows the page you are on.
            const lines = isFolded
              ? group.pages.filter((page) => page.to === openLine)
              : group.pages
            return (
              <div key={group.id} data-tone={group.tone} className="mt-2 first:mt-0">
                <button
                  type="button"
                  onClick={() => toggleFold(group.id)}
                  aria-expanded={!isFolded}
                  // The heading stays at the top of the menu while its own pages scroll past.
                  className="bg-tone-light text-tone-ink sticky top-0 z-10 flex min-h-8 w-full items-center gap-2 rounded-lg px-2.5 text-left text-[13px] font-bold outline-offset-[-2px] pointer-coarse:min-h-11"
                >
                  <span className="bg-tone-ink text-card flex size-5 shrink-0 items-center justify-center rounded-md">
                    <Icon className="size-3" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1 truncate">{group.heading}</span>
                  {isFolded && <WaitingCount count={waitingAt(group.pages)} />}
                  <ChevronDown
                    className={cn('size-4 shrink-0 transition-transform', isFolded && '-rotate-90')}
                    aria-hidden
                  />
                </button>
                {lines.length > 0 && (
                  <div className="space-y-0.5 pt-0.5">{lines.map(renderLine)}</div>
                )}
              </div>
            )
          })
        )}
      </nav>
    </div>
  )
}
