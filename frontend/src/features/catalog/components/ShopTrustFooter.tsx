import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Banknote, Clock, Scale, Sprout, Truck } from 'lucide-react'
import { Logo } from '@/components/Logo'
import { useAuthStore } from '@/features/auth/store'
import { usePublicStoreSettings } from '@/features/settings/hooks'
import { formatClock } from '@/lib/i18nFormatters'
import { formatPrice } from '@/lib/money'

/** End of the shop page: why to buy here, the delivery rules and links. */
export function ShopTrustFooter() {
  const { t } = useTranslation()
  const { settings } = usePublicStoreSettings()
  const isLoggedIn = useAuthStore((s) => Boolean(s.user))

  const promises = [
    { icon: Sprout, title: t('shop.trustPickedTitle'), body: t('shop.trustPickedBody') },
    { icon: Scale, title: t('shop.trustWeightTitle'), body: t('shop.trustWeightBody') },
    { icon: Banknote, title: t('shop.trustPaymentTitle'), body: t('shop.trustPaymentBody') },
  ]
  const links = [
    { to: '/shop', label: t('nav.shop') },
    { to: '/shop/orders', label: t('nav.orders') },
    { to: '/display/prices', label: t('shop.viewTodaysRates') },
    ...(isLoggedIn ? [] : [{ to: '/login', label: t('auth.login') }]),
  ]

  return (
    <footer className="bg-card border-border/80 mt-4 rounded-xl border shadow-[var(--shadow-card)]">
      <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-3 lg:px-6">
        {promises.map(({ icon: Icon, title, body }) => (
          <div key={title} className="flex items-start gap-3">
            <span className="bg-sage text-primary flex size-9 shrink-0 items-center justify-center rounded-lg">
              <Icon className="size-4.5" aria-hidden />
            </span>
            <div className="min-w-0">
              <h2 className="text-foreground text-sm leading-snug font-bold">{title}</h2>
              <p className="text-muted-foreground text-xs leading-relaxed">{body}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="border-border/70 grid grid-cols-1 gap-4 border-t p-4 sm:grid-cols-2 lg:grid-cols-3 lg:px-6">
        <div className="space-y-1.5">
          <Logo size="sm" showDevanagari />
          <p className="text-muted-foreground text-xs leading-relaxed">{t('shop.footerTagline')}</p>
        </div>

        <div className="text-muted-foreground space-y-1.5 text-xs">
          <h2 className="text-foreground text-sm font-bold">{t('shop.footerDeliveryTitle')}</h2>
          <p className="flex items-start gap-1.5">
            <Clock className="text-primary mt-px size-3.5 shrink-0" aria-hidden />
            <span>{t('shop.cutoffBefore', { time: formatClock(settings.cutoffTime, t) })}</span>
          </p>
          <p className="flex items-start gap-1.5">
            <Truck className="text-primary mt-px size-3.5 shrink-0" aria-hidden />
            <span>
              {t('shop.deliveryStripSummary', {
                min: formatPrice(settings.minOrder),
                free: formatPrice(settings.freeDeliveryAbove),
                fee: formatPrice(settings.deliveryFee),
              })}
            </span>
          </p>
        </div>

        <nav aria-label={t('shop.footerLinksTitle')} className="sm:col-span-2 lg:col-span-1">
          <h2 className="text-foreground text-sm font-bold">{t('shop.footerLinksTitle')}</h2>
          <ul className="flex flex-wrap gap-x-4">
            {links.map((link) => (
              <li key={link.to}>
                <Link
                  to={link.to}
                  className="text-primary inline-flex min-h-9 items-center text-sm font-medium underline-offset-4 hover:underline pointer-coarse:min-h-11 pointer-coarse:min-w-11"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  )
}
