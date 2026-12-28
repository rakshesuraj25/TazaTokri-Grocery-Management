import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowLeft } from 'lucide-react'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { cn } from '@/lib/utils'

const DOUBLE_TAP_MS = 500

interface SidePanelProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  /** A smaller line below the title. */
  subtitle?: string | null
  /** To the page before this one in the same panel. */
  onBack?: () => void
  /** More room on a PC, for photos and longer texts. */
  isWide?: boolean
  /** The part that scrolls and, below it, what stays in view: see `SidePanelBody` and `SidePanelFooter`. */
  children: ReactNode
  'data-testid'?: string
}

/** A panel of the shop: from the side on a PC, from below on a phone. */
export function SidePanel({
  open,
  onOpenChange,
  title,
  subtitle,
  onBack,
  isWide = false,
  children,
  'data-testid': testId,
}: SidePanelProps) {
  const { t } = useTranslation()
  const isDesktop = useMediaQuery('(min-width: 1024px)')
  const openedAt = useRef(0)
  useEffect(() => {
    if (open) openedAt.current = performance.now()
  }, [open])
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={isDesktop ? 'right' : 'bottom'}
        aria-describedby={undefined}
        data-testid={testId}
        // Some people tap twice on everything. The second tap meets the page behind the panel and would close it.
        onPointerDownOutside={(event) => {
          if (performance.now() - openedAt.current < DOUBLE_TAP_MS) event.preventDefault()
        }}
        className={
          isDesktop
            ? cn('w-full gap-3 overflow-hidden p-0 pt-4', isWide ? 'max-w-xl' : 'max-w-md')
            : 'max-h-[88dvh] gap-3 overflow-hidden p-0 pt-4 pb-[env(safe-area-inset-bottom)]'
        }
      >
        <SheetHeader className={cn('gap-0.5 px-4', onBack && 'relative pl-14')}>
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label={t('common.back')}
              title={t('common.back')}
              className="text-foreground hover:bg-muted absolute -top-1.5 left-2 flex size-11 items-center justify-center rounded-full transition-colors"
            >
              <ArrowLeft className="size-5" aria-hidden />
            </button>
          )}
          <SheetTitle className="font-organic text-2xl leading-tight font-semibold break-words">
            {title}
          </SheetTitle>
          {subtitle && <p className="text-muted-foreground text-sm">{subtitle}</p>}
        </SheetHeader>
        {children}
      </SheetContent>
    </Sheet>
  )
}

/** So much below the edge is worth a sign. */
const WORTH_A_SIGN_PX = 72

/** The part of the panel that scrolls. While there is more below, a carrot points down at it. */
export function SidePanelBody({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const view = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const [hasMore, setHasMore] = useState(false)
  const measure = useCallback(() => {
    const el = view.current
    if (el) setHasMore(el.scrollHeight - el.clientHeight - el.scrollTop > WORTH_A_SIGN_PX)
  }, [])
  useEffect(() => {
    if (!view.current || !content.current || typeof ResizeObserver === 'undefined') return
    const watcher = new ResizeObserver(measure)
    watcher.observe(view.current)
    watcher.observe(content.current)
    return () => watcher.disconnect()
  }, [measure])

  return (
    <div className="group/body relative flex min-h-0 flex-auto flex-col">
      <div
        ref={view}
        onScroll={measure}
        className="carrot-scroll min-h-0 flex-auto overflow-y-auto overscroll-contain"
      >
        <div ref={content} className="space-y-4 px-4 pb-4">
          {children}
        </div>
      </div>
      {hasMore && (
        <>
          <span
            aria-hidden
            className="animate-fade-in from-card pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-linear-to-t to-transparent pointer-fine:right-4"
          />
          <button
            type="button"
            onClick={() =>
              view.current?.scrollBy({ top: view.current.clientHeight * 0.75, behavior: 'smooth' })
            }
            aria-label={t('common.moreBelow')}
            title={t('common.moreBelow')}
            data-testid="more-below"
            className="animate-fade-in bg-card border-primary/40 absolute bottom-1.5 left-1/2 flex size-11 -translate-x-1/2 items-center justify-center rounded-full border-2 shadow-lg group-has-[+[data-panel-footer]]/body:-bottom-2.5"
          >
            <img src="/friends/carrot.webp" alt="" className="animate-dip h-7 w-auto" />
          </button>
        </>
      )}
    </div>
  )
}

/** The price and the button: always in view at the end of the panel. */
export function SidePanelFooter({ children }: { children: ReactNode }) {
  return (
    <div data-panel-footer className="border-border border-t px-4 pt-3 pb-4">
      {children}
    </div>
  )
}
