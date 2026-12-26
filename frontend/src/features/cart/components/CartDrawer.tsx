import { useTranslation } from 'react-i18next'
import { SidePanel } from '@/components/SidePanel'
import { CartContents, type CartContentsProps } from './CartContents'

interface CartDrawerProps extends CartContentsProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** The cart from the side on a PC, from below on a phone. */
export function CartDrawer({ open, onOpenChange, ...contents }: CartDrawerProps) {
  const { t } = useTranslation()
  return (
    <SidePanel open={open} onOpenChange={onOpenChange} title={t('cart.title')}>
      <CartContents {...contents} />
    </SidePanel>
  )
}
