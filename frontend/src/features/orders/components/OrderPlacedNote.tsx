import { useTranslation } from 'react-i18next'
import { useAuthStore } from '@/features/auth/store'

/** Shown once, right after ordering: a tick that draws itself and a thank you. */
export function OrderPlacedNote({ paid }: { paid: boolean }) {
  const { t } = useTranslation()
  const name = useAuthStore((s) => s.user?.fullName)
    ?.trim()
    .split(/\s+/)[0]
  return (
    <div
      role="status"
      data-testid="order-placed"
      className="bg-sage border-primary/30 text-accent-foreground flex items-center gap-3 rounded-xl border p-4"
    >
      <span className="animate-pop bg-primary text-primary-foreground flex size-11 shrink-0 items-center justify-center rounded-full">
        <svg viewBox="0 0 24 24" className="size-6" fill="none" aria-hidden>
          <path
            d="M5 12.5l4.5 4.5L19 7.5"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="24"
            className="animate-tick"
          />
        </svg>
      </span>
      <div className="min-w-0">
        <p className="font-organic text-foreground text-lg leading-tight font-semibold">
          {name ? t('orders.thanksName', { name }) : t('orders.thanks')}
        </p>
        <p className="text-sm">{t(paid ? 'orders.thanksHint' : 'orders.thanksPay')}</p>
      </div>
    </div>
  )
}
