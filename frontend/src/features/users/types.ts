import type { Role } from '@/features/auth/types'

export interface CustomerAddress {
  id: number | string
  label: string
  line1: string
  line2?: string | null
  landmark?: string | null
  pincode: string
  defaultAddress: boolean
  deliveryInstructions?: string | null
  latitude?: string | number | null
  longitude?: string | number | null
  serviceable?: boolean
}

export interface CreateAddressRequest {
  label: string
  line1: string
  line2?: string
  landmark?: string
  /** 6-digit Indian pincode */
  pincode: string
  deliveryInstructions?: string
  latitude?: number | null
  longitude?: number | null
}

/** Somebody who can log in to the shop side. */
export interface TeamMember {
  id: number
  fullName: string
  phone: string
  roles: Role[]
  avatar?: string | null
  /** False while the owner has switched this login off. */
  active: boolean
  memberSince?: string | null
}
