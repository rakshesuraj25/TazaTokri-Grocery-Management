import { useTranslation } from 'react-i18next'
import { HelpCircle, MessageCircle, Share2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Panel } from '@/components/Panel'
import { useAuthStore } from '@/features/auth/store'
import type { OrderResponse } from '@/features/orders/types'
import {
  buildCustomerSupportWaUrl,
  buildWaMeUrl,
  formatOrderWhatsAppMessage,
  mapOrderStatusToEvent,
} from '../whatsappTemplates'
import type { NotificationLanguage } from '../types'

interface CustomerOrderWhatsAppBarProps {
  order: OrderResponse
}

export function CustomerOrderWhatsAppBar({ order }: CustomerOrderWhatsAppBarProps) {
  const { t, i18n } = useTranslation()
  const user = useAuthStore((s) => s.user)

  const currentLang: NotificationLanguage =
    i18n.language === 'mr' ? 'MR' : i18n.language === 'hi' ? 'HI' : 'EN'

  const event = mapOrderStatusToEvent(order.status)
  const bill = order.finalTotal !== null ? order.finalTotal : order.estimatedTotal
  const shareText = formatOrderWhatsAppMessage({
    event,
    orderId: order.id,
    customerName: user?.fullName,
    billAmount: bill,
    language: currentLang,
  })

  const shareUrl = buildWaMeUrl(null, shareText)
  const supportUrl = buildCustomerSupportWaUrl(order.id, order.status)

  return (
    <Panel
      title={t('notifications.orderWhatsAppTitle')}
      icon={<MessageCircle className="text-primary" aria-hidden />}
      description={t('notifications.orderWhatsAppHint')}
      data-testid="customer-order-whatsapp-bar"
    >
      <div className="flex flex-wrap gap-2 [&>*]:grow">
        <Button asChild variant="outline">
          <a href={shareUrl} target="_blank" rel="noopener noreferrer">
            <Share2 className="size-4" aria-hidden />
            {t('notifications.shareStatusWa')}
          </a>
        </Button>
        <Button asChild variant="outline">
          <a href={supportUrl} target="_blank" rel="noopener noreferrer">
            <HelpCircle className="size-4" aria-hidden />
            {t('notifications.orderSupportWa')}
          </a>
        </Button>
      </div>
    </Panel>
  )
}
