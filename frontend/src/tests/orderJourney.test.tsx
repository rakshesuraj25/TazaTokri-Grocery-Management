import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { takeOtherAccountNotice, watchOtherTabs } from '@/features/auth/otherTab'
import { useAuthStore } from '@/features/auth/store'
import { deliveryApi } from '@/features/delivery/api'
import { ordersApi } from '@/features/orders/api'
import { AssignDeliveryDialog } from '@/features/orders/components/StaffOrderModals'
import type { OrderResponse } from '@/features/orders/types'
import { usePaymentCheck } from '@/features/orders/usePaymentCheck'

let client: QueryClient
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
)
const order = (status: string) => ({ id: 7, status, items: [] }) as unknown as OrderResponse

beforeEach(() => {
  client = new QueryClient()
})
afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
  sessionStorage.clear()
})

it('finds a payment that the phone did not report, and asks only while the order waits', async () => {
  const ask = vi
    .spyOn(ordersApi, 'checkOnlinePayment')
    .mockResolvedValue({ orderId: 7, status: 'PLACED' })
  const refreshed = vi.spyOn(client, 'invalidateQueries')
  const { result } = renderHook(() => usePaymentCheck(order('PENDING_PAYMENT')), { wrapper })
  await waitFor(() => expect(refreshed).toHaveBeenCalledWith({ queryKey: ['orders'] }))
  expect(await result.current()).toBe(true)

  ask.mockClear()
  renderHook(() => usePaymentCheck({ ...order('PLACED'), id: 8 } as OrderResponse), { wrapper })
  expect(ask).not.toHaveBeenCalled()
})

it('gives an order to a rider with one tap, and says who has it', async () => {
  vi.spyOn(deliveryApi, 'listPeople').mockResolvedValue([
    { id: 3, fullName: 'Rider One', phone: '9000000003' },
    { id: 4, fullName: 'Rider Two', phone: '9000000004' },
  ])
  vi.spyOn(deliveryApi, 'listOrderDeliveries').mockResolvedValue([])
  const assign = vi.spyOn(deliveryApi, 'assignOrder').mockResolvedValue({} as never)
  const onClose = vi.fn()
  render(<AssignDeliveryDialog order={order('PACKED')} onClose={onClose} />, { wrapper })
  const give = screen.getByRole('button', { name: 'Assign delivery' })
  expect(give).toBeDisabled()
  fireEvent.click(await screen.findByRole('radio', { name: /Rider Two/ }))
  fireEvent.click(give)
  await waitFor(() => expect(assign).toHaveBeenCalledWith(7, '4'))
  await waitFor(() => expect(onClose).toHaveBeenCalled())
})

it('starts again when another person logs in in a second tab', () => {
  useAuthStore.setState({ user: { phone: '9000000001', roles: ['CUSTOMER'] } as never })
  const reload = vi.fn()
  watchOtherTabs(reload)
  const otherTab = (phone: string, fullName: string) =>
    window.dispatchEvent(
      new StorageEvent('storage', {
        key: 'tazatokri-auth',
        newValue: JSON.stringify({ state: { user: { phone, fullName } } }),
      }),
    )
  otherTab('9000000001', 'Same Person')
  expect(reload).not.toHaveBeenCalled()
  otherTab('9000000003', 'Rider One')
  expect(reload).toHaveBeenCalledOnce()
  expect(takeOtherAccountNotice()).toBe('Rider One')
  expect(takeOtherAccountNotice()).toBeNull()
})
