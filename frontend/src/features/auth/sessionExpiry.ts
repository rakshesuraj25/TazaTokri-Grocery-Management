import type { QueryClient } from '@tanstack/react-query'
import { catalogKeys } from '@/features/catalog/hooks'
import { useAuthStore } from './store'

/** Screens meant for customers in the shop. Nobody is there to log in, so never leave them. */
function isDisplayScreen(pathname: string): boolean {
  return pathname.startsWith('/display/')
}

/**
 * The server rejected our login (HTTP 401): clear the whole session, then send the user to login.
 * A display screen also ends the old session, but stays open and keeps its public prices.
 */
export function handleUnauthorized(
  queryClient: QueryClient,
  pathname: string,
  goTo: (url: string) => void,
): void {
  const wasLoggedIn = !!useAuthStore.getState().user
  useAuthStore.getState().logout()

  if (isDisplayScreen(pathname)) {
    const publicKey = JSON.stringify(catalogKeys.publicList())
    queryClient.removeQueries({
      predicate: (q) => JSON.stringify(q.queryKey.slice(0, 2)) !== publicKey,
    })
    return
  }

  queryClient.clear()
  if (wasLoggedIn && !pathname.startsWith('/login')) {
    goTo(`/login?expired=1&next=${encodeURIComponent(pathname)}`)
  }
}
