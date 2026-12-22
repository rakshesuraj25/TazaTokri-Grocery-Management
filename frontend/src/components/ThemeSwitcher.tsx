import { useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import { Monitor, Moon, Sun } from 'lucide-react'
import {
  getThemePreference,
  setThemePreference,
  subscribeTheme,
  type ThemePreference,
} from '@/lib/theme'
import { cn } from '@/lib/utils'

const NEXT: Record<ThemePreference, ThemePreference> = {
  system: 'light',
  light: 'dark',
  dark: 'system',
}

const ICON = { system: Monitor, light: Sun, dark: Moon } as const

/** One small button that cycles: device setting → light → dark. */
export function ThemeSwitcher({ className }: { className?: string }) {
  const { t } = useTranslation()
  const pref = useSyncExternalStore(subscribeTheme, getThemePreference, () => 'system' as const)
  const Icon = ICON[pref]
  const label = `${t('common.theme')}: ${t(`common.themeOption.${pref}`)}`

  return (
    <button
      type="button"
      data-testid="theme-switcher"
      // Read the stored choice at click time, so quick double taps step correctly.
      onClick={() => setThemePreference(NEXT[getThemePreference()])}
      aria-label={label}
      title={label}
      className={cn(
        'bg-muted border-border text-muted-foreground hover:text-foreground inline-flex size-9 shrink-0 items-center justify-center rounded-md border transition-colors',
        className,
      )}
    >
      <Icon className="size-4" aria-hidden />
    </button>
  )
}
