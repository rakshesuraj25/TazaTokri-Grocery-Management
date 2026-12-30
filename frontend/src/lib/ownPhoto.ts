import { todayIST, toISTDay } from './dates'

/**
 * The shop's own photo of a vegetable or a dish. It is on the server, which puts the time it was taken at the end of the
 * address: a new photo has a new address, so no phone shows the old one.
 */
const OWN_PHOTO = /^\/api\/public\/(?:vegetables|dishes)\/[\w-]+\/photo\?v=(\d+)$/

export const isOwnPhoto = (imageUrl?: string | null) => OWN_PHOTO.test(imageUrl ?? '')

/** When the shop took its own photo; null for every other photo. */
export function ownPhotoTakenAt(imageUrl?: string | null): Date | null {
  const time = OWN_PHOTO.exec(imageUrl ?? '')?.[1]
  return time ? new Date(Number(time)) : null
}

export function isPhotoOfToday(imageUrl?: string | null): boolean {
  const taken = ownPhotoTakenAt(imageUrl)
  return taken !== null && toISTDay(taken) === todayIST()
}
