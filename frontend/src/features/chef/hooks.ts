import { useQuery } from '@tanstack/react-query'
import { chefApi } from './api'
import type { Wish } from './types'

const chefKeys = {
  page: (dish: string, lang: string) => ['chef', dish, lang] as const,
  forYou: (wish: Wish) => ['chef', 'for-you', wish] as const,
}

/** Our own recipe for a dish, with what the cook needs from the kitchen. */
export const useChefPage = (dish: string, lang: string) =>
  useQuery({
    queryKey: chefKeys.page(dish, lang),
    queryFn: () => chefApi.page(dish, lang),
    staleTime: 10 * 60_000,
  })

/** The recipe that the AI writes for exactly this cook. */
export const useRecipeForYou = (wish: Wish, enabled: boolean) =>
  useQuery({
    queryKey: chefKeys.forYou(wish),
    queryFn: () => chefApi.forYou(wish),
    enabled,
    retry: false,
    gcTime: 60 * 60_000,
    // When the AI had no time, the answer is our own recipe; then it may be asked again a little later.
    staleTime: (query) => (query.state.data?.ai ? Infinity : 60_000),
  })
