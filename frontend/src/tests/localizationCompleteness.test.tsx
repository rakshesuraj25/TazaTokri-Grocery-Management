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
import { useAuthStore } from '@/features/auth/store'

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
        if (!(key in fEn) && !key.includes('{{')) {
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
    expect(screen.getByText("Today's Sales")).toBeInTheDocument()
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
    expect(screen.queryByText("Today's Sales")).not.toBeInTheDocument()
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
})
