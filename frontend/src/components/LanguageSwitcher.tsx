import { useTranslation } from 'react-i18next'
import { Languages } from 'lucide-react'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { cn } from '@/lib/utils'

type LanguageCode = 'en' | 'mr' | 'hi'

const LANGUAGES: { code: LanguageCode; shortLabel: string; ariaName: string }[] = [
  { code: 'en', shortLabel: 'EN', ariaName: 'English' },
  { code: 'mr', shortLabel: 'मराठी', ariaName: 'मराठी (Marathi)' },
  { code: 'hi', shortLabel: 'हिंदी', ariaName: 'हिंदी (Hindi)' },
]

export function LanguageSwitcher({ className }: { className?: string }) {
  const { i18n, t } = useTranslation()
  const raw = (i18n.language || 'en').split('-')[0]
  const current: LanguageCode = raw === 'mr' || raw === 'hi' ? raw : 'en'
  // On a phone three buttons would fill half of the top bar: there it is the phone's own list.
  const isPhone = useMediaQuery('(max-width: 639px)')

  if (isPhone) {
    return (
      <span className={cn('relative inline-flex shrink-0', className)}>
        <Languages
          className="text-foreground pointer-events-none absolute top-1/2 left-3 size-4.5 -translate-y-1/2 max-[399px]:hidden"
          aria-hidden
        />
        <select
          aria-label={t('common.language')}
          data-testid="language-switcher"
          value={current}
          onChange={(event) => void i18n.changeLanguage(event.target.value)}
          className="bg-muted text-foreground field-sizing-content h-11 appearance-none rounded-full pr-3.5 pl-9 text-base font-bold max-[399px]:px-3"
        >
          {LANGUAGES.map((lang) => (
            <option
              key={lang.code}
              value={lang.code}
              className="bg-popover text-popover-foreground"
            >
              {lang.shortLabel}
            </option>
          ))}
        </select>
      </span>
    )
  }

  return (
    <div
      role="radiogroup"
      aria-label={t('common.language')}
      data-testid="language-switcher"
      className={cn('bg-muted inline-flex items-center rounded-full p-0.5', className)}
    >
      {LANGUAGES.map((lang) => {
        const active = current === lang.code
        return (
          <button
            key={lang.code}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={lang.ariaName}
            onClick={() => void i18n.changeLanguage(lang.code)}
            className={cn(
              'inline-flex min-h-9 min-w-9 items-center justify-center rounded-full px-3 text-xs transition-colors pointer-coarse:min-h-11 pointer-coarse:min-w-11 pointer-coarse:px-1.5',
              active
                ? 'bg-primary text-primary-foreground font-bold shadow-xs'
                : 'text-muted-foreground hover:text-foreground font-medium',
            )}
          >
            {lang.shortLabel}
          </button>
        )
      })}
    </div>
  )
}
