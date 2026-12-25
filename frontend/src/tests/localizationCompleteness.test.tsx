import fs from 'node:fs'
import path from 'node:path'
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { server } from '@/mocks/server'
import i18n from '@/i18n'
import en from '@/i18n/locales/en.json'
import mr from '@/i18n/locales/mr.json'
import hi from '@/i18n/locales/hi.json'
import { TooltipProvider } from '@/components/ui/tooltip'
import { StaffLayout } from '@/components/layout/StaffLayout'
import DashboardPage from '@/features/report/pages/DashboardPage'
import SuppliersPage from '@/features/purchase/pages/SuppliersPage'
import { StaffOrderCard } from '@/features/orders/components/StaffOrderCard'
import { useAuthStore } from '@/features/auth/store'
import { pickName } from '@/hooks/useVegetableName'
import { fmtDate } from '@/lib/dates'
import { formatMoney } from '@/lib/money'
import {
  translateApiErrorMessage,
  translateCategory,
  translateDeliveryStatus,
  translatePaymentChannelLabel,
  translatePaymentMethod,
  translatePaymentStatus,
  translateSupplierType,
  translateUnit,
} from '@/lib/i18nFormatters'
import { ApiRequestError } from '@/lib/api'

function flattenKeys(obj: Record<string, unknown>, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      Object.assign(out, flattenKeys(v as Record<string, unknown>, key))
    } else {
      out[key] = String(v ?? '')
    }
  }
  return out
}

function walkSourceFiles(dir: string): string[] {
  const res: string[] = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (!['tests', 'mocks', '__tests__', 'ui'].includes(entry.name)) {
        res.push(...walkSourceFiles(full))
      }
    } else if (full.endsWith('.tsx') || full.endsWith('.ts')) {
      res.push(full)
    }
  }
  return res
}

const SAMPLE_OVERVIEW = {
  kpis: {
    date: '2026-11-30',
    todaySales: 12450,
    yesterdaySales: 10200,
    salesChangeAmount: 2250,
    salesChangePercent: 22.1,
    todayOrders: 18,
    pendingOrders: 3,
    completedOrders: 14,
    cancelledOrders: 1,
    averageOrderValue: 691.67,
  },
  orderStatus: {
    pendingConfirmation: 1,
    confirmed: 1,
    preparing: 1,
    outForDelivery: 2,
    delivered: 12,
    cancelled: 1,
  },
  financials: {
    todayCashSales: 6200,
    todayDigitalSales: 6250,
    codCollected: 2400,
    codSettledToShop: 1800,
    codPendingSettlement: 600,
    supplierOutstandingPayable: 3500,
  },
  inventoryAlerts: [],
  topSellingToday: [],
  recentActivity: [],
}

describe('Complete Application Localization (EN / MR / HI)', () => {
  beforeEach(async () => {
    localStorage.clear()
    await i18n.changeLanguage('en')
    useAuthStore.setState({
      user: { userId: 1, fullName: 'Owner User', phone: '9999999999', roles: ['OWNER'] },
      activeRole: 'OWNER',
      isHydrated: true,
    })
    server.use(
      http.get('*/api/reports/overview', () => HttpResponse.json(SAMPLE_OVERVIEW)),
      http.get('*/api/orders/stream', () => new HttpResponse(null, { status: 200 })),
    )
  })

  afterEach(async () => {
    await i18n.changeLanguage('en')
    localStorage.clear()
  })

  it('maintains 100% key parity across en.json, mr.json, and hi.json with no missing t() keys in source', () => {
    const fEn = flattenKeys(en as Record<string, unknown>)
    const fMr = flattenKeys(mr as Record<string, unknown>)
    const fHi = flattenKeys(hi as Record<string, unknown>)

    const enKeys = Object.keys(fEn)
    const mrKeys = Object.keys(fMr)
    const hiKeys = Object.keys(fHi)

    expect(enKeys.filter((k) => !(k in fMr))).toEqual([])
    expect(enKeys.filter((k) => !(k in fHi))).toEqual([])
    expect(mrKeys.filter((k) => !(k in fEn))).toEqual([])
    expect(hiKeys.filter((k) => !(k in fEn))).toEqual([])

    for (const k of enKeys) {
      expect(fEn[k].trim().length, `Empty EN value for ${k}`).toBeGreaterThan(0)
      expect(fMr[k].trim().length, `Empty MR value for ${k}`).toBeGreaterThan(0)
      expect(fHi[k].trim().length, `Empty HI value for ${k}`).toBeGreaterThan(0)
    }

    const srcRoot = path.resolve(process.cwd(), 'src')
    const missingInSource: string[] = []
    for (const file of walkSourceFiles(srcRoot)) {
      const content = fs.readFileSync(file, 'utf8')
      const re = /\bt\(\s*['"]([a-zA-Z0-9_.-]+)['"]/g
      let m: RegExpExecArray | null
      while ((m = re.exec(content)) !== null) {
        const key = m[1]
        // Texts with a count come as a pair: key_one and key_other.
        const isPlural = `${key}_one` in fEn && `${key}_other` in fEn
        if (!(key in fEn) && !isPlural && !key.includes('{{')) {
          missingInSource.push(`${key} (${path.relative(srcRoot, file)})`)
        }
      }
    }
    expect(missingInSource).toEqual([])
  })

  it('translates StaffLayout and DashboardPage immediately across EN, MR, and HI and persists preference', async () => {
    const user = userEvent.setup()
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })

    render(
      <QueryClientProvider client={qc}>
        <TooltipProvider>
          <MemoryRouter initialEntries={['/staff/dashboard']}>
            <Routes>
              <Route element={<StaffLayout />}>
                <Route path="/staff/dashboard" element={<DashboardPage />} />
              </Route>
            </Routes>
          </MemoryRouter>
        </TooltipProvider>
      </QueryClientProvider>,
    )

    // 1. English
    await waitFor(() => {
      expect(screen.getByText('Quick Actions')).toBeInTheDocument()
    })
    expect(screen.getByRole('heading', { name: 'Business Overview' })).toBeInTheDocument()
    expect(screen.getByText('Order Overview (Today)')).toBeInTheDocument()
    expect(screen.getByText('Financial Overview')).toBeInTheDocument()
    expect(screen.getByText('Manage Orders')).toBeInTheDocument()
    expect(screen.getByText('Sales today')).toBeInTheDocument()
    expect(document.documentElement.lang).toBe('en')

    // 2. Switch to Marathi -> no mixed English dashboard strings remain
    await user.click(screen.getByRole('radio', { name: /Marathi/i }))
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'व्यवसायाचा आढावा' })).toBeInTheDocument()
    })
    expect(screen.getByText('जलद कृती')).toBeInTheDocument()
    expect(screen.getByText('ऑर्डरचा आढावा (आज)')).toBeInTheDocument()
    expect(screen.getByText('आर्थिक आढावा')).toBeInTheDocument()
    expect(screen.getByText('ऑर्डर व्यवस्थापित करा')).toBeInTheDocument()
    expect(screen.getByText('आजची विक्री')).toBeInTheDocument()
    expect(screen.queryByText('Business Overview')).not.toBeInTheDocument()
    expect(screen.queryByText('Quick Actions')).not.toBeInTheDocument()
    expect(screen.queryByText('Financial Overview')).not.toBeInTheDocument()
    expect(screen.queryByText('Sales today')).not.toBeInTheDocument()
    expect(localStorage.getItem('tazatokri-lang')).toBe('mr')
    expect(document.documentElement.lang).toBe('mr')

    // 3. Switch to Hindi -> proper Hindi labels appear immediately
    await user.click(screen.getByRole('radio', { name: /Hindi/i }))
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'व्यवसाय का अवलोकन' })).toBeInTheDocument()
    })
    expect(screen.getByText('त्वरित कार्रवाइयाँ')).toBeInTheDocument()
    expect(screen.getByText('ऑर्डर का अवलोकन (आज)')).toBeInTheDocument()
    expect(screen.getByText('वित्तीय अवलोकन')).toBeInTheDocument()
    expect(screen.getByText('ऑर्डर प्रबंधित करें')).toBeInTheDocument()
    expect(screen.getByText('आज की बिक्री')).toBeInTheDocument()
    expect(localStorage.getItem('tazatokri-lang')).toBe('hi')
    expect(document.documentElement.lang).toBe('hi')
  })

  it('translates categories, units, payment/delivery enums, channels, supplier types, and API errors across EN/MR/HI', async () => {
    for (const lang of ['en', 'mr', 'hi'] as const) {
      await i18n.changeLanguage(lang)
      const t = i18n.getFixedT(lang)

      expect(translateCategory('Roots & Tubers', t)).not.toBe('')
      expect(translateCategory('Leafy Greens', t)).not.toBe('')
      expect(translateUnit('KG', t)).not.toBe('')
      expect(translateUnit('BUNCH', t)).not.toBe('')
      expect(translatePaymentStatus('REFUNDED', t)).not.toBe('')
      expect(translateDeliveryStatus('ASSIGNED', t)).not.toBe('')
      expect(translatePaymentMethod('ONLINE', t)).not.toBe('')
      expect(translatePaymentChannelLabel('Shop Cash (POS)', t)).not.toBe('')
      expect(translatePaymentChannelLabel('Online (Razorpay)', t)).not.toBe('')
      expect(translateSupplierType('WHOLESALE_MARKET', t)).not.toBe('')

      if (lang !== 'en') {
        expect(translateCategory('Roots & Tubers', t)).not.toBe('Roots & Tubers')
        expect(translateUnit('KG', t)).not.toBe('KG')
        expect(translatePaymentStatus('REFUNDED', t)).not.toBe('REFUNDED')
        expect(translateDeliveryStatus('ASSIGNED', t)).not.toBe('ASSIGNED')
        expect(translatePaymentMethod('ONLINE', t)).not.toBe('ONLINE')
        expect(translatePaymentChannelLabel('Shop Cash (POS)', t)).not.toBe('Shop Cash (POS)')
        expect(translateSupplierType('WHOLESALE_MARKET', t)).not.toBe('Wholesale Market')
        expect(
          translateApiErrorMessage(new ApiRequestError({ status: 403, message: 'Forbidden' }), t),
        ).not.toBe('Forbidden')
      }
    }
  })

  it('translates fallback vegetable names and formats dates/money in EN, MR, and HI', async () => {
    for (const nameEn of ['Beetroot', 'Bitter Gourd', 'Bottle Gourd', 'Cabbage', 'Brinjal']) {
      expect(pickName({ nameEn }, 'en')).toBe(nameEn)
      expect(pickName({ nameEn }, 'mr')).not.toBe(nameEn)
      expect(pickName({ nameEn }, 'hi')).not.toBe(nameEn)
    }

    await i18n.changeLanguage('en')
    expect(fmtDate('2026-11-30')).toContain('2026')
    expect(formatMoney(12450)).toContain('₹')

    await i18n.changeLanguage('mr')
    expect(fmtDate('2026-11-30').length).toBeGreaterThan(0)

    await i18n.changeLanguage('hi')
    expect(fmtDate('2026-11-30').length).toBeGreaterThan(0)
  })

  it('renders SuppliersPage and StaffOrderCard completely in Marathi and Hindi without English leakage', async () => {
    server.use(
      http.get('*/api/suppliers/dashboard', () =>
        HttpResponse.json({
          totalSuppliers: 2,
          activeSuppliers: 1,
          totalPurchases: 15000,
          totalPayments: 10000,
          totalOutstandingPayable: 5000,
          suppliers: [
            {
              id: 1,
              name: 'Ganesh Agro',
              type: 'WHOLESALE_MARKET',
              phone: '9876543210',
              address: 'Pune Mandi',
              notes: null,
              active: true,
              purchaseCount: 4,
              totalPurchases: 15000,
              totalPayments: 10000,
              outstandingPayable: 5000,
              lastPurchaseDate: '2026-11-29',
            },
          ],
        }),
      ),
    )

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    await i18n.changeLanguage('mr')

    const sampleOrder = {
      id: 101,
      customerName: 'Ramesh',
      customerPhone: '9876543210',
      deliveryAddress: 'Kothrud, Pune',
      status: 'CONFIRMED',
      paymentMethod: 'ONLINE',
      paymentStatus: 'REFUNDED',
      deliveryStatus: 'ASSIGNED',
      dailyToken: 7,
      totalAmount: 420,
      createdAt: '2026-11-30T08:00:00Z',
      items: [],
    } as unknown as Parameters<typeof StaffOrderCard>[0]['order']

    render(
      <QueryClientProvider client={qc}>
        <TooltipProvider>
          <MemoryRouter>
            <SuppliersPage />
            <StaffOrderCard
              order={sampleOrder}
              catalogById={new Map()}
              confirmPending={false}
              onConfirm={() => {}}
              onPack={() => {}}
              onAssign={() => {}}
              onCancel={() => {}}
            />
          </MemoryRouter>
        </TooltipProvider>
      </QueryClientProvider>,
    )

    await waitFor(() => {
      expect(screen.getByText('सक्रिय पुरवठादार')).toBeInTheDocument()
    })
    expect(screen.queryByText('Active Suppliers')).not.toBeInTheDocument()
    expect(screen.queryByText('Outstanding Payable')).not.toBeInTheDocument()
    expect(screen.queryByText('Add Supplier')).not.toBeInTheDocument()
    expect(screen.queryByText(/Pay: REFUNDED/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Delivery: ASSIGNED/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Token #7/)).not.toBeInTheDocument()

    await i18n.changeLanguage('hi')
    await waitFor(() => {
      expect(screen.getByText('सक्रिय आपूर्तिकर्ता')).toBeInTheDocument()
    })
    expect(screen.queryByText('Active Suppliers')).not.toBeInTheDocument()
    expect(screen.queryByText(/Token #7/)).not.toBeInTheDocument()
  })
})
