import { lazy, type ReactElement } from 'react'
import { createBrowserRouter, Navigate } from 'react-router-dom'
import { PublicLayout } from '@/components/layout/PublicLayout'
import { CustomerLayout } from '@/components/layout/CustomerLayout'
import { RouteGuard } from '@/components/RouteGuard'
import { CustomerAccountOnly } from '@/features/auth/components/CustomerAccountOnly'
import { PageFrame } from '@/components/PageFrame'
import { prefetchShop } from '@/features/catalog/prefetchShop'
import { queryClient } from './providers'
import { staffPages } from './staffPages'

const StaffLayout = lazy(() =>
  import('@/components/layout/StaffLayout').then((m) => ({ default: m.StaffLayout })),
)
const DeliveryLayout = lazy(() =>
  import('@/components/layout/DeliveryLayout').then((m) => ({ default: m.DeliveryLayout })),
)

// Lazy-load pages by role area for code splitting
const LandingPage = lazy(() => {
  prefetchShop(queryClient)
  return import('@/features/landing/pages/LandingPage')
})
const LoginPage = lazy(() => import('@/features/auth/pages/LoginPage'))
const SignupPage = lazy(() => import('@/features/auth/pages/SignupPage'))
const ForgotPasswordPage = lazy(() => import('@/features/auth/pages/ForgotPasswordPage'))
const PolicyPage = lazy(() => import('@/features/legal/pages/PolicyPage'))
const ContactPage = lazy(() => import('@/features/legal/pages/ContactPage'))
const PhotoCreditsPage = lazy(() => import('@/features/legal/pages/PhotoCreditsPage'))
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'))
const ForbiddenPage = lazy(() => import('@/pages/ForbiddenPage'))

// Customer
const ShopPage = lazy(() => {
  prefetchShop(queryClient)
  return import('@/features/catalog/pages/ShopPage')
})
const CheckoutPage = lazy(() => import('@/features/orders/pages/CheckoutPage'))
const CustomerOrdersPage = lazy(() => import('@/features/orders/pages/CustomerOrdersPage'))
const CustomerOrderDetailPage = lazy(
  () => import('@/features/orders/pages/CustomerOrderDetailPage'),
)
const AccountPage = lazy(() => import('@/features/users/pages/AccountPage'))
const LoyaltyPage = lazy(() => import('@/features/loyalty/pages/LoyaltyPage'))

// Staff
const DashboardPage = lazy(staffPages['/staff/dashboard'])
const QuickSalePage = lazy(staffPages['/staff/sale'])
const StockPage = lazy(staffPages['/staff/stock'])
const InventoryInsightsPage = lazy(staffPages['/staff/inventory-insights'])
const BuyListPage = lazy(staffPages['/staff/buy-list'])
const VegetableProfitPage = lazy(staffPages['/staff/vegetable-profit'])
const PriceEffectPage = lazy(staffPages['/staff/price-effect'])
const MissedSalesPage = lazy(staffPages['/staff/missed-sales'])
const MandiPricesPage = lazy(staffPages['/staff/mandi-prices'])
const StaffOrdersPage = lazy(staffPages['/staff/orders'])
const StaffComplaintsPage = lazy(staffPages['/staff/complaints'])
const StockCountPage = lazy(staffPages['/staff/stock-count'])
const PricePosterPage = lazy(staffPages['/staff/price-poster'])
const CustomerHelpPage = lazy(staffPages['/staff/customer-help'])
const RiderOperationsPage = lazy(staffPages['/staff/riders'])
const CatalogPage = lazy(staffPages['/staff/catalog'])
const StaffCombosPage = lazy(staffPages['/staff/combos'])
const CatalogImagesPage = lazy(staffPages['/staff/catalog/images'])
const VegetableFormPage = lazy(staffPages['/staff/catalog/new'])
const CategoriesPage = lazy(staffPages['/staff/categories'])
const SuppliersPage = lazy(staffPages['/staff/suppliers'])
const SupplierDetailPage = lazy(() => import('@/features/purchase/pages/SupplierDetailPage'))
const QuickEntryPage = lazy(staffPages['/staff/quick-entry'])
const PurchasesPage = lazy(staffPages['/staff/purchases'])
const NewPurchasePage = lazy(staffPages['/staff/purchases/new'])
const PurchaseDetailPage = lazy(() => import('@/features/purchase/pages/PurchaseDetailPage'))
const PricingPage = lazy(staffPages['/staff/pricing'])
const DailyPricesPage = lazy(staffPages['/staff/price-suggestions'])
const PaymentsPage = lazy(staffPages['/staff/payments'])
const CashClosingPage = lazy(staffPages['/staff/cash-closing'])
const BusinessReportsPage = lazy(staffPages['/staff/reports'])
const UsersPage = lazy(staffPages['/staff/users'])
const StoreSettingsPage = lazy(staffPages['/staff/settings'])
const NotificationLogsPage = lazy(staffPages['/staff/notifications'])
const RetentionMarketingPage = lazy(staffPages['/staff/retention'])
const BackupsPage = lazy(staffPages['/staff/backups'])

// Delivery
const DeliveryOrdersPage = lazy(() => import('@/features/delivery/pages/DeliveryOrdersPage'))
const RiderDayPage = lazy(() => import('@/features/delivery/pages/RiderDayPage'))

// Public display board
const ChalkboardPriceBoardPage = lazy(
  () => import('@/features/pricing/pages/ChalkboardPriceBoardPage'),
)

// Dev
const StyleGuidePage = lazy(() => import('@/pages/StyleGuidePage'))

const wrap = (el: ReactElement) => <PageFrame>{el}</PageFrame>

export const router = createBrowserRouter([
  // Public auth routes
  {
    element: <PublicLayout />,
    children: [
      { path: '/login', element: wrap(<LoginPage />) },
      { path: '/signup', element: wrap(<SignupPage />) },
      { path: '/forgot-password', element: wrap(<ForgotPasswordPage />) },
    ],
  },

  // Customer & public editorial storefront (`/` and `/shop` share CustomerLayout)
  {
    element: <CustomerLayout />,
    children: [
      { path: '/', element: wrap(<LandingPage />) },
      { path: '/shop', element: wrap(<ShopPage />) },
      { path: '/privacy', element: wrap(<PolicyPage id="privacy" />) },
      { path: '/terms', element: wrap(<PolicyPage id="terms" />) },
      { path: '/refunds', element: wrap(<PolicyPage id="refunds" />) },
      { path: '/contact', element: wrap(<ContactPage />) },
      { path: '/photo-credits', element: wrap(<PhotoCreditsPage />) },
      {
        element: <RouteGuard requiredRoles={['CUSTOMER', 'OWNER', 'STAFF', 'DELIVERY']} />,
        children: [
          {
            element: <CustomerAccountOnly />,
            children: [
              { path: '/shop/checkout', element: wrap(<CheckoutPage />) },
              { path: '/shop/orders', element: wrap(<CustomerOrdersPage />) },
              { path: '/shop/orders/:id', element: wrap(<CustomerOrderDetailPage />) },
              { path: '/shop/rewards', element: wrap(<LoyaltyPage />) },
            ],
          },
          { path: '/shop/account', element: wrap(<AccountPage />) },
        ],
      },
    ],
  },

  // Staff routes
  {
    element: <RouteGuard requiredRoles={['OWNER', 'STAFF']} />,
    children: [
      {
        element: wrap(<StaffLayout />),
        children: [
          { path: '/staff', element: <Navigate to="/staff/sale" replace /> },
          { path: '/staff/sale', element: wrap(<QuickSalePage />) },
          { path: '/staff/quick-entry', element: wrap(<QuickEntryPage />) },
          { path: '/staff/orders', element: wrap(<StaffOrdersPage />) },
          { path: '/staff/complaints', element: wrap(<StaffComplaintsPage />) },
          { path: '/staff/customer-help', element: wrap(<CustomerHelpPage />) },
          { path: '/staff/riders', element: wrap(<RiderOperationsPage />) },
          { path: '/staff/stock', element: wrap(<StockPage />) },
          { path: '/staff/stock-count', element: wrap(<StockCountPage />) },
          { path: '/staff/price-poster', element: wrap(<PricePosterPage />) },
          { path: '/staff/combos', element: wrap(<StaffCombosPage />) },
          { path: '/staff/catalog', element: wrap(<CatalogPage />) },
          { path: '/staff/catalog/new', element: wrap(<VegetableFormPage />) },
          { path: '/staff/catalog/:id', element: wrap(<VegetableFormPage />) },
          { path: '/staff/categories', element: wrap(<CategoriesPage />) },
          { path: '/staff/purchases', element: wrap(<PurchasesPage />) },
          { path: '/staff/purchases/new', element: wrap(<NewPurchasePage />) },
          { path: '/staff/profile', element: wrap(<AccountPage />) },
          // Owner-only (UX guard; server enforces)
          {
            element: <RouteGuard requiredRoles={['OWNER']} />,
            children: [
              { path: '/staff/dashboard', element: wrap(<DashboardPage />) },
              { path: '/staff/inventory-insights', element: wrap(<InventoryInsightsPage />) },
              { path: '/staff/buy-list', element: wrap(<BuyListPage />) },
              { path: '/staff/suppliers', element: wrap(<SuppliersPage />) },
              { path: '/staff/suppliers/:id', element: wrap(<SupplierDetailPage />) },
              { path: '/staff/catalog/images', element: wrap(<CatalogImagesPage />) },
              { path: '/staff/pricing', element: wrap(<PricingPage />) },
              { path: '/staff/price-suggestions', element: wrap(<DailyPricesPage />) },
              { path: '/staff/purchases/:id', element: wrap(<PurchaseDetailPage />) },
              { path: '/staff/payments', element: wrap(<PaymentsPage />) },
              { path: '/staff/cash-closing', element: wrap(<CashClosingPage />) },
              { path: '/staff/reports', element: wrap(<BusinessReportsPage />) },
              { path: '/staff/vegetable-profit', element: wrap(<VegetableProfitPage />) },
              { path: '/staff/price-effect', element: wrap(<PriceEffectPage />) },
              { path: '/staff/missed-sales', element: wrap(<MissedSalesPage />) },
              { path: '/staff/mandi-prices', element: wrap(<MandiPricesPage />) },
              { path: '/staff/users', element: wrap(<UsersPage />) },
              { path: '/staff/settings', element: wrap(<StoreSettingsPage />) },
              { path: '/staff/notifications', element: wrap(<NotificationLogsPage />) },
              { path: '/staff/retention', element: wrap(<RetentionMarketingPage />) },
              { path: '/staff/backups', element: wrap(<BackupsPage />) },
            ],
          },
        ],
      },
    ],
  },

  // Delivery routes
  {
    element: <RouteGuard requiredRoles={['DELIVERY']} />,
    children: [
      {
        element: wrap(<DeliveryLayout />),
        children: [
          { path: '/delivery', element: wrap(<DeliveryOrdersPage />) },
          { path: '/delivery/day', element: wrap(<RiderDayPage />) },
          { path: '/delivery/profile', element: wrap(<AccountPage />) },
        ],
      },
    ],
  },

  {
    path: '/display/prices',
    element: wrap(<ChalkboardPriceBoardPage />),
  },

  // Error pages
  { path: '/403', element: wrap(<ForbiddenPage />) },
  { path: '/404', element: wrap(<NotFoundPage />) },
  { path: '*', element: wrap(<NotFoundPage />) },

  // Dev
  ...(import.meta.env.DEV ? [{ path: '/dev/styleguide', element: wrap(<StyleGuidePage />) }] : []),
])
