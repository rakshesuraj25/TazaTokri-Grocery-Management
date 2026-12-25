import type { BaseUnit } from '@/features/catalog/types'

export interface AiStatusResponse {
  /** true when bill photos may be sent to Google; off until the owner switches it on */
  billPhotos: boolean
  maxUploadBytes: number
  /** How well the last checked photos were read; only counts are kept. */
  photoScore?: { bills: number; lines: number; right: number }
}

export interface PurchaseInvoiceDraftLineDto {
  rawItemName: string
  vegetableId: number | string | null
  matchedVegetableName: string | null
  baseUnit: BaseUnit | null
  quantity: string | number
  rawUnit: string
  ratePerUnit: string | number
  extractedLineTotal: string | number | null
  calculatedLineTotal: string | number
  lineTotalMismatch: boolean
  matched: boolean
  confidence: 'HIGH' | 'MEDIUM' | 'LOW' | 'UNMATCHED' | string
  note?: string | null
  /** a person must check this line against the bill */
  unclear?: boolean
}

export interface PurchaseInvoiceDraftDto {
  /** Set for a photo, so its score can be sent after the purchase is saved. */
  readId?: number | null
  supplierName: string | null
  matchedSupplierId: number | string | null
  invoiceDate: string | null
  invoiceNumber: string | null
  transportCost: string | number
  invoiceGrandTotal: string | number | null
  calculatedItemsTotal: string | number
  calculatedGrandTotal: string | number
  totalMismatch: boolean
  totalMismatchWarning: string | null
  unmatchedItemsCount: number
  unclearItemsCount?: number
  extractionSource: string
  warnings: string[]
  items: PurchaseInvoiceDraftLineDto[]
}

export interface QuickSaleDraftLineDto {
  rawLineText: string
  rawItemName: string
  vegetableId: number | string | null
  matchedVegetableName: string | null
  matchedNameMr?: string | null
  matchedNameHi?: string | null
  baseUnit: BaseUnit | null
  quantity: string | number
  rawUnit: string
  currentUnitPrice: string | number | null
  estimatedLineTotal: string | number | null
  availableStock: string | number | null
  stockSufficient: boolean
  matched: boolean
  confidence: 'HIGH' | 'MEDIUM' | 'LOW' | 'UNMATCHED' | string
  warning?: string | null
}

export interface QuickSaleDraftDto {
  extractionSource: string
  totalExtractedCount: number
  matchedCount: number
  unmatchedCount: number
  estimatedSubtotal: string | number
  warnings: string[]
  items: QuickSaleDraftLineDto[]
}
