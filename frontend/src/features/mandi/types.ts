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
  /** The market our prices are compared with; null = the average of all markets. */
  market: string | null
  /** The shop's nearest mandi, spelled as in the file when that day has it. */
  nearestMarket: string
  /** The market that was wanted but has no prices that day, so another one is shown. */
  missingMarket: string | null
  lines: MandiLine[]
  unmatched: string[]
}
