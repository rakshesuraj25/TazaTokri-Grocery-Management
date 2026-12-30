import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api, toApiError } from '@/lib/api'

/** By dish: the address of the shop's own photo. A dish that is not here shows the photo of the app. */
type OwnPhotos = Record<string, string | undefined>

export const dishPhotosApi = {
  list: () => api.get<OwnPhotos>('/api/public/dish-photos', { public: true }),
  save: (dish: string, photo: Blob) => {
    const form = new FormData()
    form.append('photo', photo, 'dish.jpg')
    return api.post<OwnPhotos>(`/api/owner/dishes/${dish}/photo`, form)
  },
  remove: (dish: string) => api.delete<OwnPhotos>(`/api/owner/dishes/${dish}/photo`),
}

const KEY = ['dish-photos'] as const

export function useOwnDishPhotos(): OwnPhotos {
  const { data } = useQuery({
    queryKey: KEY,
    queryFn: dishPhotosApi.list,
    staleTime: 5 * 60_000,
    retry: false,
  })
  return data ?? {}
}

/** Saves a new own photo of a dish, or takes it away (`null`). */
export function useDishPhoto(dish: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (photo: Blob | null) =>
      photo ? dishPhotosApi.save(dish, photo) : dishPhotosApi.remove(dish),
    onSuccess: (photos) => qc.setQueryData(KEY, photos),
    onError: (err) => toast.error(toApiError(err).message),
  })
}
