import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const MOST_PEOPLE = 12

/** How much this family eats, against what most families of the same size take. */
export const PORTIONS = { LIGHT: 0.75, NORMAL: 1, HEARTY: 1.3 } as const
export type Portion = keyof typeof PORTIONS
export const SPICES = ['MILD', 'MEDIUM', 'HOT'] as const
export type Spice = (typeof SPICES)[number]

/** How the cook wants a dish. */
export interface Taste {
  spice: Spice
  /** Without onion and garlic. */
  plain: boolean
  /** In a hurry. */
  quick: boolean
}

interface Kitchen extends Taste {
  /** For how many people this family cooks. */
  people: number
  portion: Portion
  setPeople: (people: number) => void
  setPortion: (portion: Portion) => void
  setTaste: (change: Partial<Taste>) => void
}

/** Kept on this phone, so every dish has the right amounts and the right taste next time. */
export const usePeople = create<Kitchen>()(
  persist(
    (set) => ({
      people: 4,
      portion: 'NORMAL',
      spice: 'MEDIUM',
      plain: false,
      quick: false,
      setPeople: (people) => set({ people: Math.min(MOST_PEOPLE, Math.max(1, people)) }),
      setPortion: (portion) => set({ portion }),
      setTaste: (change) => set(change),
    }),
    { name: 'tazatokri-people' },
  ),
)

/** For how many usual eaters to buy and cook. */
export const useServings = () => usePeople((s) => s.people * PORTIONS[s.portion])
