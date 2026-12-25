import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuthStore } from '../store'
import { workHomeOf } from '../workHome'

/** "Back to dashboard" for people who work here; nothing for customers. */
export function WorkHomeLink({ className }: { className?: string }) {
  const { t } = useTranslation()
  const home = workHomeOf(useAuthStore((s) => s.user))
  if (!home) return null
  return (
    <Link
      to={home.to}
      data-testid="work-home-link"
      className={cn(
        'touch-target bg-primary text-primary-foreground hover:bg-deep-green inline-flex shrink-0 items-center gap-1.5 rounded-[10px] px-3 text-sm font-semibold whitespace-nowrap transition-colors',
        className,
      )}
    >
      <ArrowLeft className="size-4 shrink-0" aria-hidden />
      {t(`workHome.${home.role}`)}
    </Link>
  )
}
