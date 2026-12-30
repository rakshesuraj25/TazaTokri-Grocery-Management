/** A part of a photo, as shares (0 to 1) of its width and height. */
export interface CropBox {
  left: number
  top: number
  right: number
  bottom: number
}

/** Longest side of the picture we send: enough to read handwriting, small enough for a slow connection. */
const LONGEST_SIDE = 1600

/** A profile picture is shown at most 96 px wide, and a phone draws three dots for each of them. */
const PROFILE_SIDE = 320

/** The server keeps a profile photo only up to this size. */
const PROFILE_BYTES = 60 * 1024

/** As big as our standard photos of vegetables. */
const VEGETABLE_SIDE = 600

/** A dish is shown bigger than a vegetable. */
const DISH_SIDE = 800

/** Every customer loads the photos of the shop, so they stay light. The server takes at most 200 KB. */
const SHOP_BYTES = 130 * 1024

/** The other photos are kept in the shop's database too, so they stay well below the server's limit of 2 MB. */
const PHOTO_BYTES = 500 * 1024

/**
 * Makes a new JPEG from only the part inside the box. Everything outside it is really gone, and so are the
 * hidden details a phone adds to a photo, such as the place and time.
 */
export function cropPhoto(
  img: HTMLImageElement,
  box: CropBox,
  longestSide = LONGEST_SIDE,
  quality = 0.88,
): Promise<Blob> {
  const width = (box.right - box.left) * img.naturalWidth
  const height = (box.bottom - box.top) * img.naturalHeight
  const scale = Math.min(1, longestSide / Math.max(width, height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width * scale))
  canvas.height = Math.max(1, Math.round(height * scale))
  const ctx = canvas.getContext('2d')
  if (!ctx) return Promise.reject(new Error('canvas not available'))
  ctx.imageSmoothingQuality = 'high'
  // See-through parts of a picture would turn black in a JPEG.
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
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
      quality,
    ),
  )
}

/** The part of a photo that somebody chose for their profile, small enough for the database. */
export async function cutProfilePhoto(img: HTMLImageElement, box: CropBox): Promise<Blob> {
  const photo = await cropPhoto(img, box, PROFILE_SIDE)
  return photo.size <= PROFILE_BYTES ? photo : cropPhoto(img, box, PROFILE_SIDE, 0.6)
}

/** A photo with many small parts, such as coriander, needs more bytes: then it gets a little less sharp. */
async function cutShopPhoto(img: HTMLImageElement, box: CropBox, side: number): Promise<Blob> {
  const photo = await cropPhoto(img, box, side, 0.82)
  if (photo.size <= SHOP_BYTES) return photo
  const lighter = await cropPhoto(img, box, side, 0.65)
  return lighter.size <= SHOP_BYTES ? lighter : cropPhoto(img, box, VEGETABLE_SIDE, 0.55)
}

export const cutVegetablePhoto = (img: HTMLImageElement, box: CropBox) =>
  cutShopPhoto(img, box, VEGETABLE_SIDE)

export const cutDishPhoto = (img: HTMLImageElement, box: CropBox) =>
  cutShopPhoto(img, box, DISH_SIDE)

/**
 * Makes a whole photo small enough to send: 5 MB from a phone become less than 0.5 MB, without the hidden place and
 * time. A photo that this browser cannot open is sent as it is, and the server decides.
 */
export async function shrinkPhoto(photo: File, longestSide = LONGEST_SIDE): Promise<Blob> {
  let address: string | null = null
  try {
    address = URL.createObjectURL(photo)
    const img = new Image()
    img.src = address
    await img.decode()
    const whole = { left: 0, top: 0, right: 1, bottom: 1 }
    const small = await cropPhoto(img, whole, longestSide, 0.82)
    return small.size <= PHOTO_BYTES ? small : await cropPhoto(img, whole, longestSide * 0.75, 0.7)
  } catch {
    return photo
  } finally {
    if (address) URL.revokeObjectURL(address)
  }
}
