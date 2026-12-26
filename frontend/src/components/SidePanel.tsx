import { useEffect, useRef, type ReactNode } from 'react'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { useMediaQuery } from '@/hooks/useMediaQuery'

const DOUBLE_TAP_MS = 500

interface SidePanelProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  /** A smaller line below the title. */
  subtitle?: string | null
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
  children,
  'data-testid': testId,
}: SidePanelProps) {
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
            ? 'w-full max-w-md gap-3 overflow-hidden p-0 pt-4'
            : 'max-h-[88dvh] gap-3 overflow-hidden p-0 pt-4 pb-[env(safe-area-inset-bottom)]'
        }
      >
        <SheetHeader className="gap-0.5 px-4">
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

/** The part of the panel that scrolls. */
export function SidePanelBody({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-0 flex-auto space-y-4 overflow-y-auto overscroll-contain px-4 pb-4">
      {children}
    </div>
  )
}

/** The price and the button: always in view at the end of the panel. */
export function SidePanelFooter({ children }: { children: ReactNode }) {
  return <div className="border-border border-t px-4 pt-3 pb-4">{children}</div>
}
