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

/** A new price the assistant filled in. It is not saved: the owner checks it on the quick entry page. */
export interface AssistantPriceLine {
  vegetableId: number
  name: string
  unit: string
  /** The price now; null when there is none yet. */
  now: string | number | null
  price: string | number
}

export interface AssistantAnswer {
  text: string
  tools: string[]
  /** set when the customer's shopping list was read: the app offers to check it and add it to the basket */
  basket: ListLineDto[] | null
  /** purchase forms filled in for the owner to open, check and save */
  forms?: AssistantPurchaseForm[] | null
  /** new prices filled in for the owner to check and save */
  prices?: AssistantPriceLine[] | null
  /** titles of the guide parts the answer came from */
  sources?: string[]
  /** questions that follow from this answer */
  next?: string[]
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

export interface AssistantPurchaseForm {
  supplierId: number | null
  supplierName: string | null
  items: {
    vegetableId: number
    name: string
    unit: string
    quantity: string | number
    rate: string | number | null
  }[]
  estimatedTotal: string | number
}

interface MorningName {
  vegetableId: number
  nameEn: string
  nameMr: string | null
  nameHi: string | null
  unit: string
}

export interface MorningItem extends MorningName {
  qty: string | number
  urgent: boolean
}

export interface MorningPrice extends MorningName {
  price: string | number
  cost: string | number
}

/** The 7 am message: our own numbers, and the AI's sentences when it wrote them. */
export interface MorningMessage {
  facts: {
    date: string
    /** India time, without a time zone */
    madeAt: string
    buyCount: number
    urgentCount: number
    buyTotal: string | number
    buy: MorningItem[]
    spoilCount: number
    spoilValue: string | number
    maySpoil: MorningItem[]
    belowCostCount: number
    belowCost: MorningPrice[]
    riderCash: string | number
  }
  text: string | null
}
