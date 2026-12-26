import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Bike, KeyRound, MessageSquareWarning, Package, type LucideIcon } from 'lucide-react'
import { useWaitingWork, type WaitingWork } from '../waitingWork'

const ICON: Record<keyof WaitingWork, LucideIcon> = {
  orders: Package,
  riders: Bike,
  complaints: MessageSquareWarning,
  help: KeyRound,
}

/** At the counter: online work that waits, each a link to its page. Takes no room when nothing waits. */
export function WaitingStrip() {
  const { t } = useTranslation()
  const waiting = useWaitingWork()
  if (waiting.length === 0) return null
  return (
    <nav
      aria-label={t('staff.waiting.title')}
      data-testid="waiting-strip"
      className="no-scrollbar flex gap-2 max-sm:-mx-3 max-sm:overflow-x-auto max-sm:px-3 sm:flex-wrap"
    >
      {waiting.map(({ kind, to, count }) => {
        const Icon = ICON[kind]
        return (
          <Link
            key={kind}
            to={to}
            className="card-press bg-tomato-light text-tomato border-tomato/30 inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm font-semibold whitespace-nowrap pointer-coarse:min-h-11"
          >
            <Icon className="size-4 shrink-0" aria-hidden />
            {t(`staff.waiting.${kind}`, { count })}
          </Link>
        )
      })}
    </nav>
  )
}
