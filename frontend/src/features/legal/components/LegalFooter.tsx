import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { cn } from '@/lib/utils'

const PAGES = ['privacy', 'terms', 'refunds', 'contact', 'photo-credits'] as const

/** Links every shop website must have, at the end of each customer page. */
export function LegalFooter({ className }: { className?: string }) {
  const { t } = useTranslation()
  return (
    <footer
      className={cn('border-border/70 text-muted-foreground border-t px-3 py-3 text-sm', className)}
    >
      <nav
        aria-label={t('legal.footerAria')}
        className="flex flex-wrap items-center justify-center gap-x-5"
      >
        {PAGES.map((page) => (
          <Link
            key={page}
            to={`/${page}`}
            className="hover:text-primary inline-flex min-h-11 min-w-11 items-center justify-center"
          >
            {t(`legal.${page}`)}
          </Link>
        ))}
      </nav>
    </footer>
  )
}
