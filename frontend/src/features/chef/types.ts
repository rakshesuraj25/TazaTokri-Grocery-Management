import type { Spice } from '@/features/dishes/people'

export interface RecipeStep {
  text: string
  minutes: number
}

/** Something that goes with a dish. A dish of ours has no name here: the app knows it by its id. */
export interface MenuLine {
  id: string
  name: string | null
  why: string | null
}

export interface Recipe {
  dish: string
  /** The AI wrote these words; otherwise they come from our own recipe book. */
  ai: boolean
  steps: RecipeStep[]
  tip: string
  menu: MenuLine[]
}

export type KitchenUnit = 'tsp' | 'tbsp' | 'cup' | 'g' | 'piece' | 'pinch'

/** What the cook has at home, for four people. Without an amount: to taste. */
export interface HomeLine {
  item: string
  name: string
  amount: number | null
  unit: KitchenUnit | null
}

export interface ChefPageDto {
  recipe: Recipe
  home: HomeLine[]
  /** The AI can be asked now. */
  chefIsIn: boolean
}

/** All that the server hears, and all that Google gets: a dish and choices from our own lists. */
export interface Wish {
  dish: string
  lang: string
  people: number
  spice: Spice
  plain: boolean
  quick: boolean
}
