import { createContext } from 'react'

/** Shows the details of a vegetable. Where a page has no such panel, its cards stay plain. */
export const OpenVegetable = createContext<((id: number) => void) | null>(null)
