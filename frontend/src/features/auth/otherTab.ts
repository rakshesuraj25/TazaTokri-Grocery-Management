import { useAuthStore } from './store'

const NOTICE = 'tazatokri-other-account'

/**
 * One browser holds one login. When somebody logs in as another person in a second tab, this tab would go on showing
 * the first person's page while the server already sees the second. So the page starts again with the new account.
 */
export function watchOtherTabs(reload: () => void) {
  window.addEventListener('storage', (event) => {
    if (event.key !== 'tazatokri-auth') return
    const before = useAuthStore.getState().user
    let after: { phone?: string; fullName?: string } | null = null
    try {
      after = JSON.parse(event.newValue ?? '{}')?.state?.user ?? null
    } catch {
      return
    }
    if (before?.phone === after?.phone) return
    if (after) sessionStorage.setItem(NOTICE, after.fullName || after.phone || '')
    reload()
  })
}

/** The name to mention once after such a restart. */
export function takeOtherAccountNotice(): string | null {
  const name = sessionStorage.getItem(NOTICE)
  sessionStorage.removeItem(NOTICE)
  return name
}
