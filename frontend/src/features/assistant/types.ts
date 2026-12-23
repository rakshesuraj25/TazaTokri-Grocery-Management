import type { Role } from '@/features/auth/types'
import type { ListLineDto } from '@/features/catalog/listToBasket'

/** Phase 5.7: the assistant. */
export interface AssistantStatus {
  enabled: boolean
  role: Role
  remainingToday: number
}

export interface AssistantTurn {
  role: 'user' | 'model'
  text: string
}

export interface AssistantAnswer {
  text: string
  tools: string[]
  /** set when the customer's shopping list was read: the app offers to check it and add it to the basket */
  basket: ListLineDto[] | null
  remainingToday: number
}

/** Phase 5.9: the AI's monthly note on how each vegetable did. */
export interface ProductHealthNote {
  month: string
  lang: string
  body: string | null
  createdAt: string | null
  enabled: boolean
}
