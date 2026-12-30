import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { toApiError } from '@/lib/api'
import { catalogApi } from './api'
import { seedDefaultCatalog } from './defaultCatalog'
import type { CreateVegetableRequest, StaffCatalogItem, UpdateVegetableRequest } from './types'
import { soldFirst } from './visibility'

export const catalogKeys = {
  all: ['catalog'] as const,
  publicList: () => [...catalogKeys.all, 'public'] as const,
  staffCatalog: () => [...catalogKeys.all, 'staff'] as const,
  categories: () => [...catalogKeys.all, 'categories'] as const,
  vegetables: () => [...catalogKeys.all, 'vegetables'] as const,
  vegetable: (id: number | string) => [...catalogKeys.all, 'vegetable', String(id)] as const,
  trending: () => [...catalogKeys.all, 'trending'] as const,
  together: (ids: number[]) => [...catalogKeys.all, 'together', ids.join(',')] as const,
}

export const publicVegetablesQuery = queryOptions({
  queryKey: catalogKeys.publicList(),
  queryFn: () => catalogApi.listPublicVegetables(),
})

/** Asked again every two minutes while the shop is on the screen: new prices, stock and photos come by themselves. */
export function usePublicVegetables(enabled = true) {
  return useQuery({ ...publicVegetablesQuery, enabled, refetchInterval: 2 * 60_000 })
}

/** Phase 5.5: trending ids. The server re-reads sales at most every 30 minutes, so 10 is plenty here. */
export const trendingQuery = queryOptions({
  queryKey: catalogKeys.trending(),
  queryFn: () => catalogApi.trending(),
  staleTime: 10 * 60_000,
  retry: false,
})

export function useTrendingIds() {
  return useQuery({ ...trendingQuery, refetchInterval: 10 * 60_000 })
}

/** Phase 5.3: suggestions for the basket. Sorted ids, so the same basket shares one cached answer. */
export function useBoughtTogether(ids: number[]) {
  const sorted = [...ids].sort((a, b) => a - b)
  return useQuery({
    queryKey: catalogKeys.together(sorted),
    queryFn: () => catalogApi.boughtTogether(sorted),
    enabled: sorted.length > 0,
    staleTime: 5 * 60_000,
    retry: false,
  })
}

export function useStaffCatalog() {
  return useQuery({
    queryKey: catalogKeys.staffCatalog(),
    queryFn: () => catalogApi.listStaffCatalog(),
    select: soldFirst,
    staleTime: 0,
  })
}

export function useCategories() {
  return useQuery({
    queryKey: catalogKeys.categories(),
    queryFn: () => catalogApi.listCategories(),
  })
}

export function useCreateCategory() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: { name: string }) => catalogApi.createCategory(body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: catalogKeys.categories() })
    },
  })
}

export function useVegetables() {
  return useQuery({
    queryKey: catalogKeys.vegetables(),
    queryFn: () => catalogApi.listVegetables(),
  })
}

export function useVegetable(id?: number | string) {
  return useQuery({
    queryKey: catalogKeys.vegetable(id ?? ''),
    queryFn: () => catalogApi.getVegetable(id!),
    enabled: id !== undefined && id !== '',
  })
}

export function useCreateVegetable() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: CreateVegetableRequest) => catalogApi.createVegetable(body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: catalogKeys.all })
    },
  })
}

export function useUpdateVegetable(id: number | string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: UpdateVegetableRequest) => catalogApi.updateVegetable(id, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: catalogKeys.all })
    },
  })
}

/** Saves a new own photo of a vegetable, or takes it away (`null`). */
export function useVegetablePhoto(id: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (photo: Blob | null) =>
      photo ? catalogApi.savePhoto(id, photo) : catalogApi.removePhoto(id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: catalogKeys.all }),
    onError: (err) => toast.error(toApiError(err).message),
  })
}

/**
 * Optimistic toggle for today's availability on a vegetable.
 */
export function useToggleAvailability() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, value }: { id: number | string; value: boolean }) =>
      catalogApi.setAvailability(id, value),
    onMutate: async ({ id, value }) => {
      await qc.cancelQueries({ queryKey: catalogKeys.staffCatalog() })
      const prev = qc.getQueryData<StaffCatalogItem[]>(catalogKeys.staffCatalog())
      if (prev) {
        qc.setQueryData<StaffCatalogItem[]>(
          catalogKeys.staffCatalog(),
          prev.map((item) =>
            String(item.id) === String(id) ? { ...item, available: value } : item,
          ),
        )
      }
      return { prev }
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(catalogKeys.staffCatalog(), ctx.prev)
      toast.error('Could not update availability')
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: catalogKeys.all })
    },
  })
}

export function useToggleActive() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, value }: { id: number | string; value: boolean }) =>
      catalogApi.setActive(id, value),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: catalogKeys.all })
    },
  })
}

export function useSeedCatalog() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => seedDefaultCatalog(),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: catalogKeys.all })
      void qc.invalidateQueries({ queryKey: ['pricing'] })
    },
  })
}
