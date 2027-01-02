import type { ReactNode } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { useMediaQuery } from '@/hooks/useMediaQuery'

/**
 * A button that opens a box to choose something from: beside the button on a PC; on a phone a panel from the top, so
 * the keyboard never covers it.
 */
export function Picker({
  title,
  trigger,
  open,
  onOpenChange,
  children,
}: {
  /** What is chosen here: the heading on a phone, and for screen readers. */
  title: string
  trigger: ReactNode
  open: boolean
  onOpenChange: (open: boolean) => void
  children: ReactNode
}) {
  const isPhone = useMediaQuery('(max-width: 639px)')
  // `modal`: it can also be scrolled where it opens above another box.
  return (
    <Popover.Root modal={!isPhone} open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger asChild>{trigger}</Popover.Trigger>
      {isPhone ? (
        <Sheet open={open} onOpenChange={onOpenChange}>
          <SheetContent
            side="top"
            aria-describedby={undefined}
            className="max-h-[92dvh] gap-3 overflow-hidden p-4"
          >
            <SheetHeader>
              <SheetTitle>{title}</SheetTitle>
            </SheetHeader>
            {children}
          </SheetContent>
        </Sheet>
      ) : (
        <Popover.Portal>
          <Popover.Content
            aria-label={title}
            align="start"
            sideOffset={6}
            collisionPadding={8}
            className="data-[state=open]:animate-grow-in bg-popover text-popover-foreground border-border z-50 flex max-h-(--radix-popover-content-available-height) max-w-[calc(100vw-1rem)] min-w-(--radix-popover-trigger-width) origin-(--radix-popover-content-transform-origin) flex-col gap-2 rounded-xl border p-2.5 shadow-[var(--shadow-floating)] outline-none"
          >
            {children}
          </Popover.Content>
        </Popover.Portal>
      )}
    </Popover.Root>
  )
}
