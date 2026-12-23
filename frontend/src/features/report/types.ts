import type { BaseUnit } from '@/features/catalog/types'

export interface DailyPaymentSplit {
  method: string
  bills: number
  total: string | number
}

export interface DailyTopItem {
  vegetableId: number | string
  name: string
  quantity: string | number
  revenue: string | number
}

export interface DailyQuantityItem {
  vegetableId: number | string
  name: string
  quantity: string | number
}

/**
 * Daily owner report.
 * IMPORTANT: `purchaseSpend` is total purchase spend today, NOT profit.
 * Label it "Purchases today", never "profit".
 */
export interface DailyReportResponse {
  date: string
  totalSales: string | number
  totalBills: number
  averageBill: string | number
  byPayment: DailyPaymentSplit[]
  topItems: DailyTopItem[]
  purchaseSpend: string | number
  wastage: DailyQuantityItem[]
  stock: DailyQuantityItem[]
}

export interface WastageReasonLine {
  reason: string
  entries: number
  totalQuantity: string | number
  estimatedLoss: string | number
}

export interface WastageVegetableLine {
  vegetableId: number | string
  nameEn: string
  nameMr?: string | null
  nameHi?: string | null
  baseUnit: BaseUnit
  quantity: string | number
  avgPurchaseCostPerUnit: string | number | null
  estimatedLoss: string | number | null
}

export interface WastagePeriodSummary {
  totalEntries: number
  totalEstimatedLoss: string | number
  byReason: WastageReasonLine[]
  byVegetable: WastageVegetableLine[]
}

export interface WastageEntryLine {
  id: number | string
  vegetableId: number | string
  vegetableName: string
  baseUnit: BaseUnit
  quantity: string | number
  reason: string
  note?: string | null
  createdBy?: number | string | null
  createdByName?: string | null
  createdAt: string
  unitPurchaseCost: string | number | null
  estimatedLoss: string | number | null
}

export interface WastageReportResponse {
  date: string
  weekStart: string
  daily: WastagePeriodSummary
  weekly: WastagePeriodSummary
  entries: WastageEntryLine[]
}

export interface ValuationLineDto {
  vegetableId: number | string
  nameEn: string
  nameMr?: string | null
  nameHi?: string | null
  baseUnit: BaseUnit
  currentStock: string | number
  unitLandedCost: string | number | null
  estimatedValue: string | number | null
}

export interface InventoryValuationDto {
  totalEstimatedValue: string | number
  costedVegetablesCount: number
  uncostedVegetablesCount: number
  items: ValuationLineDto[]
}

export interface StockMovementLineDto {
  vegetableId: number | string
  nameEn: string
  nameMr?: string | null
  nameHi?: string | null
  baseUnit: BaseUnit
  openingStock: string | number
  purchasesQty: string | number
  onlineSalesNetQty: string | number
  quickSalesQty: string | number
  wastageQty: string | number
  adjustmentsQty: string | number
  closingStock: string | number
}

export interface PaymentMethodLineDto {
  channel: 'COUNTER' | 'ONLINE' | string
  method: string
  transactions: number
  amount: string | number
}

export interface BestSellerLineDto {
  vegetableId: number | string
  nameEn: string
  baseUnit: BaseUnit
  totalQtySold: string | number
  totalRevenue: string | number
}

export interface SalesPerformanceDto {
  todayRevenue: string | number
  weekRevenue: string | number
  monthRevenue: string | number
  periodTotalRevenue: string | number
  periodTotalTransactions: number
  averageTransactionValue: string | number
  counterSalesRevenue: string | number
  counterSalesCount: number
  onlineOrdersRevenue: string | number
  onlineOrdersCount: number
  paymentBreakdown: PaymentMethodLineDto[]
  bestSellingVegetables: BestSellerLineDto[]
}

export interface ProfitabilitySummaryDto {
  merchandiseRevenue: string | number
  deliveryFeesCollected: string | number
  costedMerchandiseRevenue: string | number
  estimatedCogs: string | number
  estimatedGrossProfit: string | number
  grossMarginPercent: string | number
  wastageCost: string | number
  estimatedNetContribution: string | number
  uncostedSoldItemsCount: number
  isEstimate: boolean
}

export interface PurchaseBatchLineDto {
  purchaseItemId: number | string
  purchaseId: number | string
  purchaseDate: string
  daysSincePurchase: number
  supplierName: string
  vegetableId: number | string
  vegetableName: string
  baseUnit: BaseUnit
  receivedQuantity: string | number
  estimatedRemainingQuantity: string | number
  landedCostPerUnit: string | number
  currentSellingPrice: string | number | null
}

export interface BusinessIntelligenceReportResponse {
  fromDate: string
  toDate: string
  inventoryValuation: InventoryValuationDto
  stockMovements: StockMovementLineDto[]
  salesPerformance: SalesPerformanceDto
  profitability: ProfitabilitySummaryDto
  freshnessBatches: PurchaseBatchLineDto[]
  /** Phase 4.2; optional so an older backend still type-checks. */
  vegetableProfit?: VegetableProfitLineDto[]
}

/** Phase 4.3: today's summary as numbers; the screen writes the sentences. */
export interface DaySummaryItem {
  vegetableId: number
  nameEn: string
  nameMr: string | null
  nameHi: string | null
  unit: string
  qty: string | number
  amount: string | number | null
}

export type DaySummaryWarningCode =
  | 'CASH_DIFFERENCE'
  | 'CANCELLED_BILLS'
  | 'BELOW_COST'
  | 'SLOW_MOVERS'
  | 'NEGATIVE_STOCK'

export interface DaySummaryWarning {
  code: DaySummaryWarningCode
  amount: string | number | null
  count: number | null
  date: string | null
  items: DaySummaryItem[]
}

export interface DaySummaryResponse {
  date: string
  sales: string | number
  yesterdaySales: string | number
  /** null when there were no sales yesterday */
  changePercent: string | number | null
  counterBills: number
  onlineOrders: number
  topSeller: DaySummaryItem | null
  mostWasted: DaySummaryItem | null
  wastageCost: string | number
  profitAfterWastage: string | number
  warnings: DaySummaryWarning[]
}

/** Profit and wastage for one vegetable over the report period (costs are estimates). */
export interface VegetableProfitLineDto {
  vegetableId: number
  nameEn: string
  nameMr: string | null
  nameHi: string | null
  baseUnit: string
  qtySold: string | number
  revenue: string | number
  /** null when the vegetable has no purchase entries, so its profit is unknown */
  unitCost: string | number | null
  estimatedCost: string | number | null
  grossProfit: string | number | null
  marginPercent: string | number | null
  wastageQty: string | number
  wastageCost: string | number | null
  wastagePercent: string | number
  netProfit: string | number | null
  lossMaking: boolean
}

export interface OperationalHealthResponse {
  status: 'UP' | 'DEGRADED' | string
  databaseConnected: boolean
  applicationVersion: string
  environment: string
  timestampIst: string
  providers: {
    whatsappCloudConfigured: boolean
    geminiAiConfigured: boolean
    razorpayConfigured: boolean
    sentryConfigured: boolean
    proofStorageProvider: string
  }
  lastBackup: {
    available: boolean
    status: string
    lastBackupAt: string | null
    backupFileName: string | null
    fileSizeBytes?: number
    sha256Checksum?: string | null
  }
}

/** Phase 5.1: GET /api/reports/missed-sales. Money and quantities are decimal strings. */
export interface MissedSalesLineDto {
  vegetableId: number
  nameEn: string
  nameMr: string | null
  nameHi: string | null
  baseUnit: BaseUnit | null
  shortPackedQty: string
  shortPackedAmount: string
  notPackedQty: string
  notPackedAmount: string
  shopCancelledQty: string
  shopCancelledAmount: string
  customerCancelledQty: string
  customerCancelledAmount: string
  expiredQty: string
  expiredAmount: string
  unavailableDays: number
  ordersAffected: number
  missedAmount: string
}

export interface MissedSalesTotalsDto {
  missedAmount: string
  shortPackedAmount: string
  notPackedAmount: string
  shopCancelledAmount: string
  customerCancelledAmount: string
  expiredAmount: string
  packedExtraAmount: string
  ordersAffected: number
  shopCancelledOrders: number
  customerCancelledOrders: number
  expiredOrders: number
  complaints: number
  complaintRefunds: string
}

export interface MissedSalesResponse {
  month: string
  from: string
  to: string
  /** First day on/off switches were recorded; null until the first switch. */
  availabilityHistoryFrom: string | null
  totals: MissedSalesTotalsDto
  lines: MissedSalesLineDto[]
}

/** Phase 5.3: two vegetables bought together in `together` baskets. */
export interface BoughtTogetherPairDto {
  firstId: number
  firstEn: string
  firstMr: string | null
  firstHi: string | null
  firstUnit: BaseUnit | null
  secondId: number
  secondEn: string
  secondMr: string | null
  secondHi: string | null
  secondUnit: BaseUnit | null
  together: number
}

export interface BoughtTogetherResponse {
  windowDays: number
  basketsCounted: number
  pairs: BoughtTogetherPairDto[]
}
