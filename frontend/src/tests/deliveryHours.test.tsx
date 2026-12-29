import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { byRound } from '@/features/orders/byRound'
import { DeliveryHoursCard } from '@/features/settings/components/DeliveryHoursCard'
import {
  deliveryDayText,
  deliveryOnText,
  deliveryWhen,
  nextDelivery,
  roundsText,
} from '@/features/settings/deliveryDay'
import i18n from '@/i18n'
import { DEFAULT_DELIVERY_HOURS } from '@/lib/businessRules'
import { server } from '@/mocks/server'

const rules = { cutoffTime: '16:00', deliveryHours: DEFAULT_DELIVERY_HOURS }
const at = (time: string) => new Date(`2026-12-29T${time}:00+05:30`)

afterEach(async () => {
  vi.useRealTimers()
  await i18n.changeLanguage('en')
})

/** The same moments as in DeliveryHoursTests on the server. */
describe('the round an order comes with', () => {
  it.each([
    ['00:30', true, '08:00'],
    ['05:59', true, '08:00'],
    ['06:00', true, '17:00'],
    ['15:59', true, '17:00'],
    ['16:00', false, '08:00'],
    ['23:50', false, '08:00'],
  ])('ordered at %s', (time, isToday, from) => {
    expect(nextDelivery(rules, at(time))).toMatchObject({ isToday, from })
  })

  it('never promises an evening round that is over', () => {
    expect(nextDelivery({ ...rules, cutoffTime: '23:00' }, at('20:00')).isToday).toBe(false)
    expect(nextDelivery({ ...rules, cutoffTime: '00:00' }, at('10:00')).isToday).toBe(false)
  })

  it('says only the day when the hours are switched off or the server is older', () => {
    vi.useFakeTimers({ now: at('10:00') })
    const off = { ...rules, deliveryHours: { ...DEFAULT_DELIVERY_HOURS, shown: false } }
    for (const one of [off, { cutoffTime: '16:00' }]) {
      expect(deliveryDayText(one, i18n.t)).toBe('Order before 4 PM for delivery today')
      expect(roundsText(one, i18n.t)).toBe('')
    }
  })

  it('tells the customer the day and the hours', async () => {
    vi.useFakeTimers({ now: at('10:00') })
    expect(deliveryDayText(rules, i18n.t)).toBe(
      'Order before 4 PM, and it comes today, 5 PM to 8 PM',
    )
    vi.setSystemTime(at('01:00'))
    expect(deliveryDayText(rules, i18n.t)).toBe('Order now, and it comes today, 8 AM to 11 AM')
    vi.setSystemTime(at('21:00'))
    expect(deliveryDayText(rules, i18n.t)).toBe(
      'Order now, and it comes tomorrow, 30 Dec, 8 AM to 11 AM',
    )
    await i18n.changeLanguage('mr')
    expect(deliveryDayText(rules, i18n.t)).toContain('सकाळी ८ ते सकाळी ११')
  })

  it('shows the hours of an order only when they were promised', () => {
    const order = { deliveryDate: '2026-12-29', deliveryFrom: '17:00', deliveryTo: '20:00' }
    expect(deliveryWhen(order, i18n.t)).toMatch(/29 Dec.*, 5 PM to 8 PM$/)
    expect(deliveryWhen({ deliveryDate: '2026-12-29' }, i18n.t)).not.toContain('PM')
    expect(deliveryOnText(order, i18n.t)).toMatch(/^Delivery on 29 Dec.*, 5 PM to 8 PM$/)
    expect(deliveryOnText({ deliveryDate: '2026-12-29' }, i18n.t)).toMatch(/^Delivery on 29 Dec/)
  })
})

it('sorts orders by day and round, those without hours last on their day', () => {
  const orders = [
    { id: 1, deliveryDate: '2026-12-30', deliveryFrom: '08:00' },
    { id: 2, deliveryDate: '2026-12-29', deliveryFrom: null },
    { id: 3, deliveryDate: '2026-12-29', deliveryFrom: '17:00' },
    { id: 4, deliveryDate: '2026-12-29', deliveryFrom: '08:00' },
  ]
  expect([...orders].sort(byRound).map(({ id }) => id)).toEqual([4, 3, 2, 1])
})

describe('the owner sets the hours', () => {
  const open = (cutoffTime: string) => {
    const saved = vi.fn()
    const settings = { cutoffTime, storeOpen: true, deliveryHours: DEFAULT_DELIVERY_HOURS }
    server.use(
      http.get('*/api/owner/settings', () => HttpResponse.json(settings)),
      http.put('*/api/owner/settings/delivery-hours', async ({ request }) => {
        const body = (await request.json()) as typeof DEFAULT_DELIVERY_HOURS
        saved(body)
        return HttpResponse.json({ ...settings, deliveryHours: body })
      }),
    )
    render(
      <QueryClientProvider client={new QueryClient()}>
        <DeliveryHoursCard />
      </QueryClientProvider>,
    )
    return saved
  }

  it('warns when orders are taken after the evening round has started', async () => {
    open('19:00')
    expect(await screen.findByTestId('hours-late-cutoff')).toHaveTextContent('7 PM')
  })

  it('refuses rounds that overlap and saves good ones', async () => {
    const saved = open('16:00')
    const end = await screen.findAllByLabelText('Until')
    expect(screen.queryByTestId('hours-late-cutoff')).not.toBeInTheDocument()
    const button = screen.getByRole('button', { name: 'Save delivery times' })
    fireEvent.change(end[0], { target: { value: '18:00' } })
    expect(button).toBeDisabled()
    fireEvent.change(end[0], { target: { value: '12:00' } })
    fireEvent.click(button)
    await waitFor(() =>
      expect(saved).toHaveBeenCalledWith({ ...DEFAULT_DELIVERY_HOURS, morningTo: '12:00' }),
    )
  })
})
