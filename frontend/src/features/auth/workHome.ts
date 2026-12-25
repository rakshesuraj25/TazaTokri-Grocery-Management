import { defaultRole, ROLE_HOME } from './roles'
import type { Role, AuthUser } from './types'

export type WorkRole = Exclude<Role, 'CUSTOMER'>

/**
 * Where somebody who works here goes back to from the shop: the owner's dashboard, the counter or the
 * rider's deliveries. Null for customers and guests.
 */
export function workHomeOf(
  user: Pick<AuthUser, 'roles'> | null,
): { role: WorkRole; to: string } | null {
  const role = user && defaultRole(user.roles)
  return role && role !== 'CUSTOMER' ? { role, to: ROLE_HOME[role] } : null
}

/** Online orders, addresses and points belong to customer accounts; the server refuses all others. */
export function canOrderOnline(user: Pick<AuthUser, 'roles'> | null): boolean {
  return !user || user.roles.includes('CUSTOMER')
}
