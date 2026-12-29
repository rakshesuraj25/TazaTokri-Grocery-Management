import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, renderHook, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RunningOrder } from '@/features/orders/components/RunningOrder'
import type { OrderResponse } from '@/features/orders/types'
import { useOrderLiveUpdates } from '@/features/orders/useOrderLiveUpdates'

/** One open line to the server that the test can write on and cut. */
function line() {
  let out: ReadableStreamDefaultController<Uint8Array>
  const body = new ReadableStream<Uint8Array>({ start: (controller) => void (out = controller) })
  return {
    response: new Response(body, { status: 200 }),
    say: (text: string) => out.enqueue(new TextEncoder().encode(text)),
    cut: () => out.close(),
  }
}

const order = (id: number, status: OrderResponse['status']) =>
  ({ id, status, items: [] }) as unknown as OrderResponse

describe('orders that move on by themselves', () => {
  const client = new QueryClient()
  const refreshed = vi.spyOn(client, 'invalidateQueries')
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MemoryRouter>
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    </MemoryRouter>
  )
  const orderRefreshes = () =>
    refreshed.mock.calls.filter(([what]) => String(what?.queryKey) === 'orders').length

  beforeEach(() => {
    localStorage.setItem('token', 'a-login')
    refreshed.mockClear()
  })
  afterEach(() => {
    localStorage.clear()
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('asks again after every step, after a lost line and when the phone wakes up', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const lines = [line(), line()]
    const calls: string[] = []
    vi.stubGlobal('fetch', (url: string) => {
      calls.push(url)
      return Promise.resolve(lines[calls.length - 1].response)
    })
    const { unmount } = renderHook(() => useOrderLiveUpdates('customer'), { wrapper })
    await waitFor(() => expect(calls).toHaveLength(1))
    expect(calls[0]).toContain('/api/customer/orders/stream')
    expect(orderRefreshes()).toBe(0)

    lines[0].say('event:order-updated\ndata:{"orderId":5}\n\n')
    await waitFor(() => expect(orderRefreshes()).toBe(1))

    lines[0].cut()
    await act(() => vi.advanceTimersByTimeAsync(2100))
    await waitFor(() => expect(calls).toHaveLength(2))
    await waitFor(() => expect(orderRefreshes()).toBe(2))

    act(() => void document.dispatchEvent(new Event('visibilitychange')))
    expect(orderRefreshes()).toBe(3)
    unmount()
    document.dispatchEvent(new Event('visibilitychange'))
    expect(orderRefreshes()).toBe(3)
  })

  it('replaces a line that went silent, and fetches the lists while there is no line', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    let calls = 0
    vi.stubGlobal('fetch', (_url: string, { signal }: RequestInit) => {
      calls++
      if (calls > 1) return Promise.reject(new Error('no network'))
      // Open, but nothing ever comes: a phone that changed from Wi-Fi to mobile data.
      const body = new ReadableStream({
        start: (out) => signal!.addEventListener('abort', () => out.error(new Error('ended'))),
      })
      return Promise.resolve(new Response(body, { status: 200 }))
    })
    const { unmount } = renderHook(() => useOrderLiveUpdates('ops'), { wrapper })
    await waitFor(() => expect(calls).toBe(1))
    await act(() => vi.advanceTimersByTimeAsync(61_000))
    expect(calls).toBe(1)
    await act(() => vi.advanceTimersByTimeAsync(35_000))
    expect(calls).toBeGreaterThan(1)
    const before = orderRefreshes()
    await act(() => vi.advanceTimersByTimeAsync(31_000))
    expect(orderRefreshes()).toBeGreaterThan(before)
    unmount()
  })

  it('the shop shows the order that is furthest on its way, and nothing when all have arrived', () => {
    vi.stubGlobal('fetch', () => new Promise(() => undefined))
    const { rerender } = render(
      <RunningOrder
        orders={[order(9, 'PLACED'), order(8, 'OUT_FOR_DELIVERY'), order(7, 'DELIVERED')]}
      />,
      { wrapper },
    )
    const strip = screen.getByTestId('running-order')
    expect(strip).toHaveAttribute('href', '/shop/orders/8')
    expect(strip).toHaveTextContent('Your order #8')
    expect(strip).toHaveTextContent('Out for Delivery')
    expect(strip).toHaveTextContent('+1 more')

    rerender(<RunningOrder orders={[order(8, 'DELIVERED'), order(6, 'CANCELLED')]} />)
    expect(screen.queryByTestId('running-order')).toBeNull()
  })
})
