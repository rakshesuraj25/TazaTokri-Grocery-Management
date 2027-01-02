import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FirstDayGuide } from '@/components/FirstDayGuide'
import { TextSizeSwitch } from '@/components/TextSizeSwitch'
import type { Role } from '@/features/auth/types'
import { useAuthStore } from '@/features/auth/store'
import { ShopHero } from '@/features/catalog/components/ShopHero'
import type { PublicVegetable } from '@/features/catalog/types'
import { bySlug } from '@/features/dishes/dishPlan'
import { OrderPlacedNote } from '@/features/orders/components/OrderPlacedNote'
import { QuickActions } from '@/features/report/components/QuickActions'
import { SettingHistoryCard } from '@/features/settings/components/SettingHistoryCard'
import { ShetiToGhar } from '@/features/story/components/ShetiToGhar'
import { FESTIVE_DAYS, festivalOn } from '@/features/story/festivals'
import { seasonOf, seasonVegetables } from '@/features/story/season'
import { server } from '@/mocks/server'

const veg = (id: number, nameEn: string, more: Partial<PublicVegetable> = {}): PublicVegetable => ({
  id,
  nameEn,
  category: 'Everyday Vegetables',
  baseUnit: 'KG',
  pricePerUnit: '40.00',
  inStock: true,
  options: [],
  ...more,
})

function show(ui: React.ReactNode, path = '/shop') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  )
}

const logIn = (role: Role, userId = 5) =>
  useAuthStore.setState({ user: { userId, fullName: 'Sample Worker', roles: [role] } })

beforeEach(() => {
  localStorage.clear()
  useAuthStore.setState({ user: null })
})
afterEach(() => {
  vi.useRealTimers()
  document.documentElement.classList.remove('large-text')
})

describe('from the sheti to the ghar', () => {
  it('names a village only when the shop wrote it down, and only for what is in stock', () => {
    const open = vi.fn()
    show(
      <ShetiToGhar
        vegetables={[
          veg(1, 'Spinach', { cameFrom: 'Manchar' }),
          veg(2, 'Tomato'),
          veg(3, 'Okra', { cameFrom: 'Saswad', inStock: false }),
        ]}
        onOpenVegetable={open}
      />,
    )
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(5)
    expect(screen.queryByText(/Saswad/)).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Spinach · Manchar' }))
    expect(open).toHaveBeenCalledWith(1)
  })

  it('says nothing about villages when none is known', () => {
    show(<ShetiToGhar vegetables={[veg(2, 'Tomato')]} onOpenVegetable={vi.fn()} />)
    expect(screen.queryByText('Where today’s vegetables come from')).not.toBeInTheDocument()
  })
})

describe('the season', () => {
  it('follows the year of a farm in Maharashtra', () => {
    expect(['2027-01-02', '2027-02-28', '2027-11-01'].map(seasonOf)).toEqual(
      Array(3).fill('winter'),
    )
    expect(['2027-03-01', '2027-05-31'].map(seasonOf)).toEqual(Array(2).fill('summer'))
    expect(['2027-06-01', '2027-10-31'].map(seasonOf)).toEqual(Array(2).fill('rainy'))
  })

  it('shows what is in stock, and nothing when there is too little for a shelf', () => {
    const stock = [
      veg(1, 'Carrot'),
      veg(2, 'Green Peas'),
      veg(3, 'Spinach'),
      veg(4, 'Radish', { inStock: false }),
      veg(5, 'Okra'),
    ]
    const names = (list: PublicVegetable[], day: string) =>
      seasonVegetables(bySlug(list), day).map((v) => v.nameEn)
    expect(names(stock, '2027-01-02')).toEqual(['Green Peas', 'Carrot', 'Spinach'])
    expect(names(stock, '2027-04-02')).toEqual([])
  })
})

describe('festivals', () => {
  it('have the same dates as the calendar of the server', () => {
    const file = join(process.cwd(), '../backend/src/main/resources/festivals/festivals.json')
    const { days } = JSON.parse(readFileSync(file, 'utf8')) as {
      days: { key: string; from: string; to: string }[]
    }
    for (const { key, from, to } of FESTIVE_DAYS)
      expect(days.find((day) => day.key === key)).toMatchObject({ from, to })
    expect(festivalOn('2027-10-31')).toBe('diwali')
    expect(festivalOn('2027-11-01')).toBeNull()
  })

  it('dress up the shop with flowers and a greeting', () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-09-04T10:00:00+05:30') })
    show(<ShopHero />)
    expect(screen.getByTestId('toran')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Ganpati Bappa Morya')
  })
})

describe('after ordering', () => {
  it('tells in big letters when the vegetables come', () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-01-02T20:00:00+05:30') })
    const order = { deliveryDate: '2027-01-03', deliveryFrom: '08:00', deliveryTo: '11:00' }
    const { rerender } = render(<OrderPlacedNote order={order} paid />)
    expect(screen.getByText('Tomorrow, 3 Jan')).toBeInTheDocument()
    expect(screen.getByText('8 AM to 11 AM')).toBeInTheDocument()
    rerender(<OrderPlacedNote order={{ deliveryDate: '2027-01-02' }} paid />)
    expect(screen.getByText('Coming today')).toBeInTheDocument()
  })
})

describe('larger text', () => {
  it('is switched on for the whole app and remembered', () => {
    render(<TextSizeSwitch />)
    const button = screen.getByRole('switch', { name: 'Larger text' })
    fireEvent.click(button)
    expect(document.documentElement).toHaveClass('large-text')
    expect(localStorage.getItem('tazatokri-large-text')).toBe('1')
    fireEvent.click(button)
    expect(document.documentElement).not.toHaveClass('large-text')
  })
})

describe('the first day of a worker', () => {
  it('starts with three tips, until they are read; the next worker on this phone sees them too', () => {
    logIn('STAFF')
    const first = show(<FirstDayGuide />, '/staff/sale')
    expect(within(screen.getByTestId('first-day-guide')).getAllByRole('listitem')).toHaveLength(3)
    fireEvent.click(screen.getByRole('button', { name: 'Got it' }))
    expect(screen.queryByTestId('first-day-guide')).not.toBeInTheDocument()
    first.unmount()

    const again = show(<FirstDayGuide />, '/staff/sale')
    expect(screen.queryByTestId('first-day-guide')).not.toBeInTheDocument()
    again.unmount()

    logIn('DELIVERY', 6)
    show(<FirstDayGuide />, '/delivery')
    expect(screen.getByTestId('first-day-guide')).toHaveTextContent('6-digit code')
  })

  it('does not trouble the owner, or anybody on another page', () => {
    logIn('OWNER')
    const owner = show(<FirstDayGuide />, '/staff/dashboard')
    expect(screen.queryByTestId('first-day-guide')).not.toBeInTheDocument()
    owner.unmount()
    logIn('STAFF')
    show(<FirstDayGuide />, '/staff/orders')
    expect(screen.queryByTestId('first-day-guide')).not.toBeInTheDocument()
  })
})

describe('the owner', () => {
  it('chooses the quick buttons of the dashboard', () => {
    logIn('OWNER')
    const first = show(<QuickActions />, '/staff/dashboard')
    fireEvent.click(screen.getByRole('button', { name: 'Choose buttons' }))
    const panel = within(screen.getByRole('dialog'))
    fireEvent.click(panel.getByRole('button', { name: 'Suppliers', pressed: true }))
    fireEvent.click(panel.getByRole('button', { name: 'Complaints' }))
    first.unmount()

    show(<QuickActions />, '/staff/dashboard')
    expect(screen.getByRole('link', { name: 'Complaints' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Suppliers' })).not.toBeInTheDocument()
  })

  it('sees who changed which setting', async () => {
    server.use(
      http.get('*/api/owner/setting-changes', () =>
        HttpResponse.json([
          {
            at: '2027-01-02T21:14:00',
            by: 'Sample Owner',
            setting: 'cutoffTime',
            from: '12:00',
            to: '16:00',
          },
          { at: '2027-01-01T09:00:00', by: '', setting: 'storeOpen', from: 'false', to: 'true' },
        ]),
      ),
    )
    show(<SettingHistoryCard />)
    expect(await screen.findByText('Last order time')).toBeInTheDocument()
    expect(screen.getByText('16:00')).toBeInTheDocument()
    expect(screen.getByText(/Sample Owner · 02 Jan 2027, 9:14 PM/)).toBeInTheDocument()
    expect(screen.getByText('On')).toBeInTheDocument()
  })
})
