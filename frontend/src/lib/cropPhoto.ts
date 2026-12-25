/** A part of a photo, as shares (0 to 1) of its width and height. */
export interface CropBox {
  left: number
  top: number
  right: number
  bottom: number
}

/** Longest side of the picture we send: enough to read handwriting, small enough for a slow connection. */
const LONGEST_SIDE = 1600

/**
 * Makes a new JPEG from only the part inside the box. Everything outside it is really gone, and so are the
 * hidden details a phone adds to a photo, such as the place and time.
 */
export function cropPhoto(img: HTMLImageElement, box: CropBox): Promise<Blob> {
  const width = (box.right - box.left) * img.naturalWidth
  const height = (box.bottom - box.top) * img.naturalHeight
  const scale = Math.min(1, LONGEST_SIDE / Math.max(width, height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width * scale))
  canvas.height = Math.max(1, Math.round(height * scale))
  const ctx = canvas.getContext('2d')
  if (!ctx) return Promise.reject(new Error('canvas not available'))
  ctx.drawImage(
    img,
    box.left * img.naturalWidth,
    box.top * img.naturalHeight,
    width,
    height,
    0,
    0,
    canvas.width,
    canvas.height,
  )
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('photo not readable'))),
      'image/jpeg',
      0.88,
    ),
  )
}
