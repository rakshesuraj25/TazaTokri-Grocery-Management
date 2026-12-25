import { useTranslation } from 'react-i18next'
import { BadgeCheck, MessageCircle } from 'lucide-react'
import { Panel } from '@/components/Panel'
import { Button } from '@/components/ui/button'
import { useAuthStore } from '@/features/auth/store'
import { buildWaMeUrl } from '@/features/notifications/whatsappTemplates'
import { useShopWhatsApp } from '@/features/shop-contact/hooks'
import { useMyPhoneCheck } from '../hooks'

/** Asks the customer once to confirm their number by WhatsApp. Hidden when done, or without a shop number. */
export function PhoneCheckCard() {
  const { t } = useTranslation()
  const phone = useAuthStore((s) => s.user?.phone)
  const shopNumber = useShopWhatsApp()
  const { data } = useMyPhoneCheck()
  if (!shopNumber || !data || data.checked || !data.code) return null

  return (
    <Panel
      title={t('customerHelp.myTitle')}
      description={t('customerHelp.myHint', { phone })}
      icon={<BadgeCheck className="text-primary" aria-hidden />}
      data-testid="my-phone-check"
    >
      <Button asChild variant="outline" className="w-full">
        <a
          href={buildWaMeUrl(shopNumber, t('customerHelp.myMessage', { code: data.code }))}
          target="_blank"
          rel="noopener noreferrer"
        >
          <MessageCircle aria-hidden />
          {t('customerHelp.myButton')}
        </a>
      </Button>
    </Panel>
  )
}
