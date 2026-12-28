import { api } from '@/lib/api'
import type { ChefPageDto, Recipe, Wish } from './types'

/** The server gives our own recipe after 25 seconds; nobody looks at a cook who thinks much longer than that. */
const LONGEST_WAIT_MS = 32_000

export const chefApi = {
  page: (dish: string, lang: string) =>
    api.get<ChefPageDto>(`/api/public/chef/${dish}?lang=${lang}`, { public: true }),
  forYou: ({ dish, lang, people, spice, plain, quick }: Wish) =>
    api.get<Recipe>(
      `/api/public/chef/${dish}/for-you?lang=${lang}&people=${people}&spice=${spice}&plain=${plain}&quick=${quick}`,
      { public: true, timeoutMs: LONGEST_WAIT_MS },
    ),
}
