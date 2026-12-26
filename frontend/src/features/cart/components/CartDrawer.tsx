import { useTranslation } from 'react-i18next'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { CartContents } from './CartContents'

interface CartDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCheckout: () => void
  onSaveAsBasket?: () => void
  prunedNames?: string[]
  onDismissPruned?: () => void
}

/** The cart from the side on a PC, from below on a phone. */
export function CartDrawer({ open, onOpenChange, ...contents }: CartDrawerProps) {
  const { t } = useTranslation()
  const isDesktop = useMediaQuery('(min-width: 1024px)')

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={isDesktop ? 'right' : 'bottom'}
        className={
          isDesktop
            ? 'w-full max-w-md gap-3 overflow-hidden p-0 pt-4'
            : 'max-h-[88dvh] gap-3 overflow-hidden p-0 pt-4 pb-[env(safe-area-inset-bottom)]'
        }
      >
        <SheetHeader className="px-4">
          <SheetTitle className="font-organic text-2xl leading-tight font-semibold">
            {t('cart.title')}
          </SheetTitle>
        </SheetHeader>
        <CartContents {...contents} />
      </SheetContent>
    </Sheet>
  )
}
