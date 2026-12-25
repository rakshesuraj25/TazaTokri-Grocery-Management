import { useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import { Moon, Sun } from 'lucide-react'
import { getThemePreference, resolveTheme, setThemePreference, subscribeTheme } from '@/lib/theme'
import { cn } from '@/lib/utils'

const themeNow = () => resolveTheme(getThemePreference())

/**
 * Light or dark, with one press. Until somebody presses it the app follows the phone or PC by itself, so
 * that needs no choice of its own.
 */
export function ThemeSwitcher({ className }: { className?: string }) {
  const { t } = useTranslation()
  const theme = useSyncExternalStore(subscribeTheme, themeNow, () => 'light' as const)
  const Icon = theme === 'dark' ? Sun : Moon
  const label = t(theme === 'dark' ? 'common.themeToLight' : 'common.themeToDark')

  return (
    <button
      type="button"
      data-testid="theme-switcher"
      onClick={() => setThemePreference(themeNow() === 'dark' ? 'light' : 'dark')}
      aria-label={label}
      title={label}
      className={cn(
        'bg-muted border-border text-muted-foreground hover:text-foreground inline-flex size-9 shrink-0 items-center justify-center rounded-md border transition-colors pointer-coarse:size-11',
        className,
      )}
    >
      <Icon className="size-4" aria-hidden />
    </button>
  )
}
