import type { CropBox } from './cropPhoto'

export const MAX_ZOOM = 4

/** What the window shows of a photo: the middle, as shares (0 to 1) of the photo, and how close it is. */
export interface View {
  x: number
  y: number
  zoom: number
}

interface Size {
  width: number
  height: number
}

/** In most photos the face is a little above the middle. */
export const FIRST_VIEW: View = { x: 0.5, y: 0.42, zoom: 1 }

/** Vegetables lie in the middle. */
export const MIDDLE_VIEW: View = { x: 0.5, y: 0.5, zoom: 1 }

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

/** The square that the window shows, as shares of the photo. */
function seen(zoom: number, photo: Size) {
  const side = Math.min(photo.width, photo.height) / zoom
  return { w: side / photo.width, h: side / photo.height }
}

/**
 * Moves the photo by a part of the window, and brings it closer. The window never leaves the photo, so there is never an
 * empty edge.
 */
export function moved(
  { x, y, zoom }: View,
  photo: Size,
  { dx = 0, dy = 0, closer = 1 }: { dx?: number; dy?: number; closer?: number } = {},
): View {
  const next = clamp(zoom * closer, 1, MAX_ZOOM)
  const { w, h } = seen(next, photo)
  return {
    x: clamp(x - dx * w, w / 2, 1 - w / 2),
    y: clamp(y - dy * h, h / 2, 1 - h / 2),
    zoom: next,
  }
}

export function boxOf({ x, y, zoom }: View, photo: Size): CropBox {
  const { w, h } = seen(zoom, photo)
  return { left: x - w / 2, right: x + w / 2, top: y - h / 2, bottom: y + h / 2 }
}
