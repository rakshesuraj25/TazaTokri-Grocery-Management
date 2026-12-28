/**
 * Where each staff page's code lives. The router loads a page's code when it is first opened;
 * the menu asks for it a moment earlier, while the pointer is still on the link.
 */
export const staffPages = {
  '/staff/dashboard': () => import('@/features/report/pages/DashboardPage'),
  '/staff/sale': () => import('@/features/sales/pages/QuickSalePage'),
  '/staff/quick-entry': () => import('@/features/quick-entry/pages/QuickEntryPage'),
  '/staff/stock': () => import('@/features/inventory/pages/StockPage'),
  '/staff/price-poster': () => import('@/features/price-poster/pages/PricePosterPage'),
  '/staff/stock-count': () => import('@/features/stock-count/pages/StockCountPage'),
  '/staff/inventory-insights': () => import('@/features/inventory/pages/InventoryInsightsPage'),
  '/staff/buy-list': () => import('@/features/inventory/pages/BuyListPage'),
  '/staff/vegetable-profit': () => import('@/features/report/pages/VegetableProfitPage'),
  '/staff/price-effect': () => import('@/features/pricing/pages/PriceEffectPage'),
  '/staff/missed-sales': () => import('@/features/report/pages/MissedSalesPage'),
  '/staff/mandi-prices': () => import('@/features/mandi/pages/MandiPricesPage'),
  '/staff/orders': () => import('@/features/orders/pages/StaffOrdersPage'),
  '/staff/complaints': () => import('@/features/complaints/pages/StaffComplaintsPage'),
  '/staff/customer-help': () => import('@/features/customer-help/pages/CustomerHelpPage'),
  '/staff/riders': () => import('@/features/delivery/pages/RiderOperationsPage'),
  '/staff/catalog': () => import('@/features/catalog/pages/CatalogPage'),
  '/staff/catalog/new': () => import('@/features/catalog/pages/VegetableFormPage'),
  '/staff/catalog/images': () => import('@/features/catalog/pages/CatalogImagesPage'),
  '/staff/categories': () => import('@/features/catalog/pages/CategoriesPage'),
  '/staff/combos': () => import('@/features/combos/pages/StaffCombosPage'),
  '/staff/suppliers': () => import('@/features/purchase/pages/SuppliersPage'),
  '/staff/purchases': () => import('@/features/purchase/pages/PurchasesPage'),
  '/staff/purchases/new': () => import('@/features/purchase/pages/NewPurchasePage'),
  '/staff/pricing': () => import('@/features/pricing/pages/PricingPage'),
  '/staff/price-suggestions': () => import('@/features/pricing/pages/DailyPricesPage'),
  '/staff/payments': () => import('@/features/payments/pages/PaymentsPage'),
  '/staff/cash-closing': () => import('@/features/report/pages/CashClosingPage'),
  '/staff/reports': () => import('@/features/report/pages/BusinessReportsPage'),
  '/staff/users': () => import('@/features/users/pages/UsersPage'),
  '/staff/settings': () => import('@/features/settings/pages/StoreSettingsPage'),
  '/staff/notifications': () => import('@/features/notifications/pages/NotificationLogsPage'),
  '/staff/retention': () => import('@/features/retention/pages/RetentionMarketingPage'),
  '/staff/backups': () => import('@/features/backup/pages/BackupsPage'),
}

/** Fetches a page's code ahead of the click. A failure here is harmless: the click tries again. */
export function preloadStaffPage(path: string): void {
  if (path in staffPages) staffPages[path as keyof typeof staffPages]().catch(() => undefined)
}
