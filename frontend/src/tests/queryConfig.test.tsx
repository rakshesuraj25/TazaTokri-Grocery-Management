import type { ReactNode } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { queryClient } from '@/app/providers'
import { usePublicVegetables, useStaffCatalog } from '@/features/catalog/hooks'
import { useMyDeliveryOrders, useStaffDeliveryBoard } from '@/features/delivery/hooks'
import { useStock, useStockMovements } from '@/features/inventory/hooks'
import {
  useCustomerOrder,
  useCustomerOrders,
  useStaffOrder,
  useStaffOrders,
} from '@/features/orders/hooks'
import { useBusinessOverview } from '@/features/report/overviewApi'
import { usePublicStoreSettings } from '@/features/settings/hooks'

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
}

describe('React Query cache and window-focus configuration', () => {
  afterEach(() => {
    queryClient.clear()
  })

  it('keeps global defaults with 30s staleTime, 10m gcTime, and window-focus refresh enabled', () => {
    const defaults = queryClient.getDefaultOptions().queries
    expect(defaults?.staleTime).toBe(30_000)
    expect(defaults?.gcTime).toBe(600_000)
    expect(defaults?.refetchOnWindowFocus).not.toBe(false)
  })

  it('disables refetchOnWindowFocus on SSE-backed order, delivery, and overview queries', () => {
    renderHook(() => useCustomerOrders(0, false), { wrapper })
    renderHook(() => useCustomerOrder(undefined), { wrapper })
    renderHook(() => useStaffOrders({ date: '2026-11-30' }), { wrapper })
    renderHook(() => useStaffOrder(undefined), { wrapper })
    renderHook(() => useStaffDeliveryBoard({ date: '2026-11-30' }, false), { wrapper })
    renderHook(() => useMyDeliveryOrders(), { wrapper })
    renderHook(() => useBusinessOverview(), { wrapper })

    const queries = queryClient.getQueryCache().getAll()
    const findFocusOption = (prefix: readonly unknown[]) => {
      const q = queries.find((entry) =>
        prefix.every((seg, idx) => entry.queryKey[idx] === seg),
      )
      expect(q).toBeDefined()
      return q!.observers[0]?.options.refetchOnWindowFocus
    }

    expect(findFocusOption(['orders', 'customer', 0])).toBe(false)
    expect(findFocusOption(['orders', 'customer', 'detail'])).toBe(false)
    expect(findFocusOption(['orders', 'staff', '2026-11-30'])).toBe(false)
    expect(findFocusOption(['orders', 'staff', 'detail'])).toBe(false)
    expect(findFocusOption(['delivery', 'board'])).toBe(false)
    expect(findFocusOption(['delivery', 'mine'])).toBe(false)
    expect(findFocusOption(['report', 'overview'])).toBe(false)
  })

  it('preserves window-focus refresh for inventory, stock movement, and catalog queries', () => {
    renderHook(() => useStock(undefined), { wrapper })
    renderHook(() => useStockMovements(undefined, 0), { wrapper })
    renderHook(() => usePublicVegetables(), { wrapper })
    renderHook(() => useStaffCatalog(), { wrapper })
    renderHook(() => usePublicStoreSettings(), { wrapper })

    const queries = queryClient.getQueryCache().getAll()
    const findOptions = (prefix: readonly unknown[]) => {
      const q = queries.find((entry) =>
        prefix.every((seg, idx) => entry.queryKey[idx] === seg),
      )
      expect(q).toBeDefined()
      return q!.observers[0]?.options
    }

    expect(findOptions(['inventory', 'stock'])?.refetchOnWindowFocus).not.toBe(false)
    expect(findOptions(['inventory', 'movements'])?.refetchOnWindowFocus).not.toBe(false)
    expect(findOptions(['catalog', 'public'])?.refetchOnWindowFocus).not.toBe(false)
    expect(findOptions(['catalog', 'staff'])?.refetchOnWindowFocus).not.toBe(false)
    expect(findOptions(['catalog', 'staff'])?.staleTime).toBe(0)
    expect(findOptions(['public', 'store-settings'])?.staleTime).toBe(300_000)
  })
})
