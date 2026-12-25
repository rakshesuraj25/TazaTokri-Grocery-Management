import { createContext, useContext } from 'react'
import type { LucideIcon } from 'lucide-react'

/** The part of the shop the open page belongs to. */
export interface StaffSection {
  icon?: LucideIcon
}

/**
 * Set inside the staff/owner layout. Its top bar already shows "Section › Page",
 * so page headers hide their own breadcrumb there (on screens where the top bar shows it),
 * use the calm staff title style, and show the section's icon in the section's colour.
 */
export const StaffChromeContext = createContext<StaffSection | null>(null)

export function useStaffSection(): StaffSection | null {
  return useContext(StaffChromeContext)
}
