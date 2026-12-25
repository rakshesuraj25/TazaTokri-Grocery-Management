import type { QueryClient } from '@tanstack/react-query'
import { useAuthStore } from '@/features/auth/store'
import { savedBasketsQuery } from '@/features/baskets/hooks'
import { publicCombosQuery } from '@/features/combos/hooks'
import { customerOrdersQuery } from '@/features/orders/hooks'
import { publicStoreSettingsQuery } from '@/features/settings/hooks'
import { publicVegetablesQuery, trendingQuery } from './hooks'

/**
 * Asks the server for everything the shop's first screen shows while the page's own code is still on its
 * way. On a slow phone that saves a second or two; the page then finds the answers waiting.
 */
export function prefetchShop(client: QueryClient) {
  void client.prefetchQuery(publicVegetablesQuery)
  void client.prefetchQuery(publicStoreSettingsQuery)
  void client.prefetchQuery(publicCombosQuery)
  void client.prefetchQuery(trendingQuery)

  const user = useAuthStore.getState().user
  if (user) void client.prefetchQuery(savedBasketsQuery)
  if (user?.roles.includes('CUSTOMER')) void client.prefetchQuery(customerOrdersQuery(0))
}
