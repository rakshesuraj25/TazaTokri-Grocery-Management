export type BaseUnit = 'KG' | 'PIECE' | 'BUNCH'

export interface PublicUnitOption {
  unitId: number
  label: string
  quantityInBaseUnit: string | number
  price: string | number | null
  defaultOption: boolean
}

export interface PublicVegetable {
  id: number
  nameEn: string
  nameMr?: string | null
  nameHi?: string | null
  imageUrl?: string | null
  category: string
  baseUnit: BaseUnit
  pricePerUnit: string | number | null
  inStock: boolean
  availableStock?: string | number | null
  /** Bought at the market today. */
  arrivedToday?: boolean
  /** The price per unit a day ago, only when that was clearly more than now. */
  priceBefore?: string | number | null
  /** The village or farmer it came from, when the shop wrote that in the last days. */
  cameFrom?: string | null
  options: PublicUnitOption[]
}

export interface Category {
  id: number
  name: string
  active: boolean
}

export interface VegetableUnit {
  id: number
  label: string
  quantityInBaseUnit: string | number
  defaultOption: boolean
}

export interface VegetableResponse {
  id: number
  nameEn: string
  nameMr?: string | null
  nameHi?: string | null
  imageUrl?: string | null
  categoryId: number
  categoryName: string
  baseUnit: BaseUnit
  active: boolean
  available: boolean
  units: VegetableUnit[]
  /** The village or farmer it came from, when the shop wrote that in the last days. */
  cameFrom?: string | null
}

export interface CreateVegetableUnitInput {
  label: string
  quantityInBaseUnit: string
  defaultOption: boolean
}

export interface CreateVegetableRequest {
  nameEn: string
  nameMr?: string
  nameHi?: string
  imageUrl?: string
  categoryId: number
  baseUnit: BaseUnit
  units: CreateVegetableUnitInput[]
}

export interface UpdateVegetableRequest {
  nameEn: string
  nameMr?: string
  nameHi?: string
  imageUrl?: string
  categoryId: number
  /** Left out: stays as it is. Empty: nobody knows. */
  cameFrom?: string
}

/**
 * Staff unified catalog item (vegetables + current price + stock in ONE call).
 * Used by quick-sale, stock, and pricing screens via GET /api/staff/catalog.
 */
export interface StaffCatalogOption {
  unitId: string | number
  label: string
  quantityInBaseUnit: string | number
  defaultOption: boolean
}

export interface StaffCatalogItem {
  id: string | number
  nameEn: string
  nameMr?: string | null
  nameHi?: string | null
  imageUrl?: string | null
  category: string
  baseUnit: BaseUnit
  pricePerUnit: string | number | null
  stock: string | number
  available: boolean
  options: StaffCatalogOption[]
}
