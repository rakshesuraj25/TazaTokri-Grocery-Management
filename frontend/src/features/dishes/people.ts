import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const MOST_PEOPLE = 12

/** For how many people this family cooks. Kept on this phone, so every dish has the right amounts next time. */
export const usePeople = create<{ people: number; setPeople: (people: number) => void }>()(
  persist(
    (set) => ({
      people: 4,
      setPeople: (people) => set({ people: Math.min(MOST_PEOPLE, Math.max(1, people)) }),
    }),
    { name: 'tazatokri-people' },
  ),
)
