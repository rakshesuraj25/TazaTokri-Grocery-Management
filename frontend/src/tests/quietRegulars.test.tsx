import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import i18n from '@/i18n'
import { retentionApi } from '@/features/retention/api'
import { QuietRegularsCard } from '@/features/retention/components/QuietRegularsCard'

function renderCard() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <QuietRegularsCard />
    </QueryClientProvider>,
  )
}

// Made-up customer, not a real person.
const testCustomer = {
  customerId: 7, fullName: 'Test Customer A', phone: '9000000001', orderDays: 6, usualGapDays: 7,
  daysSinceLast: 21, lastOrderDate: '2026-12-02',
}

describe('Regulars gone quiet (5.4)', () => {
  beforeEach(async () => {
    vi.restoreAllMocks()
    await i18n.changeLanguage('en')
  })

  it("shows each overdue regular with their habit and a call button", async () => {
    vi.spyOn(retentionApi, 'getQuietRegulars').mockResolvedValue({ windowDays: 180, minOrderDays: 4, customers: [testCustomer] })
    renderCard()
    const row = await screen.findByTestId('quiet-7')
    expect(row).toHaveTextContent('Test Customer A')
    expect(row).toHaveTextContent('Usually every 7 days · Last order 21 days ago (02 Dec 2026)')
    expect(screen.getByRole('link', { name: 'Call Test Customer A' })).toHaveAttribute('href', 'tel:9000000001')
  })

  it('says so when nobody is overdue', async () => {
    vi.spyOn(retentionApi, 'getQuietRegulars').mockResolvedValue({ windowDays: 180, minOrderDays: 4, customers: [] })
    renderCard()
    expect(await screen.findByTestId('quiet-regulars-empty')).toBeInTheDocument()
  })

  it('works in Hindi', async () => {
    await i18n.changeLanguage('hi')
    vi.spyOn(retentionApi, 'getQuietRegulars').mockResolvedValue({ windowDays: 180, minOrderDays: 4, customers: [testCustomer] })
    renderCard()
    expect(await screen.findByText('नियमित ग्राहक चुप हो गए')).toBeInTheDocument()
    expect(screen.getByTestId('quiet-7')).toHaveTextContent('आमतौर पर हर 7 दिन में')
  })
})
