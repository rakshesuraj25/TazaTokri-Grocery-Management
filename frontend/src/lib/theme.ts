/**
 * Light / dark theme. Default follows the device setting ("system"); a manual choice is
 * remembered on this device. Dark mode works by putting the `dark` class on <html>,
 * which switches the colour tokens in styles/globals.css.
 */
export type ThemePreference = 'system' | 'light' | 'dark'

const STORAGE_KEY = 'tazatokri-theme'
const listeners = new Set<() => void>()

function mediaQuery(): MediaQueryList | null {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-color-scheme: dark)')
    : null
}

export function getThemePreference(): ThemePreference {
  try {
    const v = localStorage.getItem(STORAGE_KEY)
    return v === 'light' || v === 'dark' ? v : 'system'
  } catch {
    return 'system'
  }
}

export function resolveTheme(pref: ThemePreference): 'light' | 'dark' {
  if (pref !== 'system') return pref
  return mediaQuery()?.matches ? 'dark' : 'light'
}

function apply(pref: ThemePreference): void {
  if (typeof document === 'undefined') return
  const resolved = resolveTheme(pref)
  const root = document.documentElement
  root.classList.toggle('dark', resolved === 'dark')
  root.style.colorScheme = resolved
}

export function setThemePreference(pref: ThemePreference): void {
  try {
    if (pref === 'system') localStorage.removeItem(STORAGE_KEY)
    else localStorage.setItem(STORAGE_KEY, pref)
  } catch {
    /* private mode: still apply for this visit */
  }
  apply(pref)
  listeners.forEach((l) => l())
}

export function subscribeTheme(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Call once before the first render so the page never flashes the wrong theme. */
export function initTheme(): void {
  apply(getThemePreference())
  mediaQuery()?.addEventListener?.('change', () => {
    if (getThemePreference() === 'system') {
      apply('system')
      listeners.forEach((l) => l())
    }
  })
}
