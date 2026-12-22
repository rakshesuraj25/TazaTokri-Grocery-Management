import { createContext, useContext } from 'react'

/**
 * True inside the staff/owner layout. Its top bar already shows "Group › Page",
 * so page headers hide their own breadcrumb there (on screens where the top bar shows it)
 * and use the calm staff title style instead of the customer serif.
 */
export const StaffChromeContext = createContext(false)

export function useInStaffChrome(): boolean {
  return useContext(StaffChromeContext)
}
