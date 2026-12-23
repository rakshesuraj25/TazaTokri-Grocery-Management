import type { BaseUnit } from '@/features/catalog/types'

/** Phase 5.6: result of loading a mandi price file. */
export interface MandiImportResult {
  saved: number
  updated: number
  skippedLines: number[]
  from: string
  to: string
}

export type MandiFlag = 'BELOW_MANDI' | 'HIGH' | 'OK' | 'NO_OUR_PRICE' | 'NOT_PER_KG'

export interface MandiLine {
  commodity: string
  markets: number
  mandiMinPerKg: string | null
  mandiModalPerKg: string
  mandiMaxPerKg: string | null
  vegetableId: number
  nameEn: string
  nameMr: string | null
  nameHi: string | null
  baseUnit: BaseUnit
  ourPrice: string | null
  ourVsMandiPercent: number | null
  flag: MandiFlag
}

export interface MandiComparison {
  date: string | null
  dates: string[]
  markets: string[]
  market: string | null
  lines: MandiLine[]
  unmatched: string[]
}
