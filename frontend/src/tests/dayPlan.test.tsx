import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import { dailyPricesApi, type DailyPrices } from '@/features/pricing/dailyPrices'
import { cashClosingApi, type DailyCashTally } from '@/features/report/cashClosingApi'
import { DayPlan } from '@/features/report/components/DayPlan'
import type { BusinessOverviewResponse } from '@/features/report/overviewApi'

vi.mock('@/hooks/useDayPart', () => ({ useDayPart: () => 'evening' }))
afterEach(() => vi.restoreAllMocks())

function show({ toPack = 0, isClosed = false, big = 0 }) {
  vi.spyOn(dailyPricesApi, 'get').mockResolvedValue({
    lines: Array.from({ length: big }, () => ({ bigChange: true, currentPrice: 30 })),
  } as DailyPrices)
  vi.spyOn(cashClosingApi, 'getTally').mockResolvedValue({
    status: isClosed ? 'CLOSED' : 'OPEN',
  } as DailyCashTally)
  const data = {
    orderStatus: { pendingConfirmation: 0, confirmed: toPack },
    inventoryAlerts: [],
  } as unknown as BusinessOverviewResponse
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <DayPlan data={data} />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}
const now = () => document.querySelector('[aria-current="step"]')

it('puts waiting orders first, whatever the time is', async () => {
  show({ toPack: 2, big: 3 })
  expect(await screen.findByText('3 prices to look at')).toBeInTheDocument()
  expect(now()).toHaveTextContent('2 orders to pack')
  expect(now()).toHaveAttribute('href', '/staff/orders')
})

it('points to the cash in the evening, and to nothing once it is counted', async () => {
  show({})
  expect(now()).toHaveTextContent('Cash')
  document.body.innerHTML = ''
  show({ isClosed: true })
  expect(await screen.findByText('Counted for today')).toBeInTheDocument()
  expect(now()).toBeNull()
})
