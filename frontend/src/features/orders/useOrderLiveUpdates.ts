import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'

const BASE_URL = import.meta.env.VITE_API_URL ?? ''

/** The server sends a sign of life every 25 seconds. Longer silence means the line is dead. */
const SILENCE_MS = 65_000
const CHECK_EVERY_MS = 30_000

/**
 * Subscribes to Server-Sent Events for live order/payment/delivery updates and invalidates
 * authoritative React Query caches so the database remains the single source of truth.
 * What happened while the line was down or the phone was asleep is fetched as soon as it is back.
 * A phone that changes from Wi-Fi to mobile data keeps a dead line without an error: the silence tells. While there is
 * no line, the lists are fetched every half minute, so nobody waits for a new order.
 */
export function useOrderLiveUpdates(scope: 'ops' | 'customer', enabled = true) {
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!enabled || typeof window === 'undefined' || typeof fetch === 'undefined') {
      return
    }
    const token = localStorage.getItem('token')
    if (!token) {
      return
    }

    let cancelled = false
    let retryDelayMs = 2000
    let lineWasLost = false
    let isOpen = false
    let lastSign = Date.now()
    let timerId: number | null = null
    let controller: AbortController | null = null

    const path = scope === 'ops' ? '/api/orders/stream' : '/api/customer/orders/stream'
    const url = `${BASE_URL}${path}`

    const invalidateAuthoritativeState = () => {
      void queryClient.invalidateQueries({ queryKey: ['orders'] })
      void queryClient.invalidateQueries({ queryKey: ['delivery'] })
      void queryClient.invalidateQueries({ queryKey: ['customer-orders'] })
      void queryClient.invalidateQueries({ queryKey: ['business-overview'] })
      void queryClient.invalidateQueries({ queryKey: ['report', 'overview'] })
    }

    const connect = async () => {
      if (cancelled) return
      controller = new AbortController()
      try {
        const res = await fetch(url, {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'text/event-stream',
          },
          signal: controller.signal,
        })
        if (!res.ok || !res.body) {
          throw new Error(`SSE HTTP ${res.status}`)
        }
        retryDelayMs = 2000
        isOpen = true
        lastSign = Date.now()
        if (lineWasLost) invalidateAuthoritativeState()
        lineWasLost = false
        const reader = res.body.getReader()
        const decoder = new TextDecoder()
        let buffer = ''

        while (!cancelled) {
          const { value, done } = await reader.read()
          if (done) break
          lastSign = Date.now()
          buffer += decoder.decode(value, { stream: true })
          const blocks = buffer.split(/\r?\n\r?\n/)
          buffer = blocks.pop() ?? ''
          for (const block of blocks) {
            if (block.includes('event:order-updated') || block.includes('event: order-updated')) {
              invalidateAuthoritativeState()
            }
          }
        }
      } catch {
        // Reconnect with bounded exponential backoff; ignore abort on unmount
      }

      isOpen = false
      if (!cancelled) {
        lineWasLost = true
        timerId = window.setTimeout(() => {
          retryDelayMs = Math.min(retryDelayMs * 2, 30_000)
          void connect()
        }, retryDelayMs)
      }
    }

    void connect()

    /** Ending it makes `connect` start again by itself. */
    const endDeadLine = () => {
      if (isOpen && Date.now() - lastSign > SILENCE_MS) controller?.abort()
    }
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return
      invalidateAuthoritativeState()
      endDeadLine()
    }
    document.addEventListener('visibilitychange', onVisible)
    const watch = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return
      endDeadLine()
      if (!isOpen) invalidateAuthoritativeState()
    }, CHECK_EVERY_MS)

    return () => {
      cancelled = true
      window.clearInterval(watch)
      document.removeEventListener('visibilitychange', onVisible)
      controller?.abort()
      if (timerId !== null) {
        window.clearTimeout(timerId)
      }
    }
  }, [scope, enabled, queryClient])
}
