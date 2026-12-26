export interface PosterItem {
  name: string
  price: string
  photo?: string
  /** A few words beside the price, for a vegetable that is cheaper now. */
  sign?: string
}

export interface PosterText {
  shop: string
  title: string
  date: string
  footer: string[]
}

export const POSTER_WIDTH = 1080
export const POSTER_HEIGHT = 1920
export const POSTER_MAX_ITEMS = 24

const FONT = "'Plus Jakarta Sans', 'Noto Sans Devanagari', 'Nirmala UI', system-ui, sans-serif"
const INK = '#1f2a22'
const GREEN = '#245c3b'
const CREAM = '#fbf8f1'

function loadPhoto(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    // A photo from another address must allow this, or the finished picture could not be saved.
    if (/^https?:/.test(url)) img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = url
  })
}

/** The biggest letters, down to a limit, with which the text still fits its place. */
function fit(
  ctx: CanvasRenderingContext2D,
  text: string,
  width: number,
  size: number,
  min: number,
  weight: number,
) {
  let s = size
  do {
    ctx.font = `${weight} ${s}px ${FONT}`
    if (ctx.measureText(text).width <= width) return text
    s -= 2
  } while (s >= min)
  let short = text
  while (short.length > 3 && ctx.measureText(`${short}…`).width > width) short = short.slice(0, -1)
  return `${short}…`
}

/** A small yellow label that ends at `right`; returns the width it takes. */
function drawSign(ctx: CanvasRenderingContext2D, text: string, right: number, middle: number) {
  ctx.font = `700 22px ${FONT}`
  const width = Math.ceil(ctx.measureText(text).width) + 24
  ctx.fillStyle = '#f6d98a'
  ctx.beginPath()
  ctx.roundRect(right - width, middle - 17, width, 34, 17)
  ctx.fill()
  ctx.fillStyle = INK
  ctx.fillText(text, right - width + 12, middle + 1)
  return width
}

/** Today's prices as one picture for WhatsApp Status (9:16). Drawn on this phone; nothing is uploaded. */
export async function drawPoster(items: PosterItem[], text: PosterText): Promise<Blob> {
  await document.fonts?.ready
  const list = items.slice(0, POSTER_MAX_ITEMS)
  const photos = await Promise.all(list.map((i) => (i.photo ? loadPhoto(i.photo) : null)))

  const canvas = document.createElement('canvas')
  canvas.width = POSTER_WIDTH
  canvas.height = POSTER_HEIGHT
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas not available')

  ctx.fillStyle = CREAM
  ctx.fillRect(0, 0, POSTER_WIDTH, POSTER_HEIGHT)
  ctx.fillStyle = GREEN
  ctx.fillRect(0, 0, POSTER_WIDTH, 330)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#ffffff'
  ctx.fillText(fit(ctx, text.shop, 960, 84, 44, 800), POSTER_WIDTH / 2, 130)
  ctx.fillText(fit(ctx, text.title, 960, 54, 34, 600), POSTER_WIDTH / 2, 215)
  ctx.fillStyle = '#f4dcae'
  ctx.fillText(fit(ctx, text.date, 960, 42, 30, 600), POSTER_WIDTH / 2, 282)

  // Few vegetables: one column with big letters. Many: two columns.
  const columns = list.length > 9 ? 2 : 1
  const rows = Math.max(1, Math.ceil(list.length / columns))
  const top = 370
  const bottom = POSTER_HEIGHT - 70 - text.footer.length * 58
  const rowHeight = Math.min(columns === 1 ? 160 : 118, (bottom - top) / rows)
  const start = top + (bottom - top - rowHeight * rows) / 2
  const columnWidth = (POSTER_WIDTH - 60 - (columns - 1) * 24) / columns

  list.forEach((item, i) => {
    const x = 30 + Math.floor(i / rows) * (columnWidth + 24)
    const y = start + (i % rows) * rowHeight
    const box = rowHeight - 14
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.roundRect(x, y, columnWidth, box, 22)
    ctx.fill()

    const side = box - 18
    const photo = photos[i]
    if (photo) {
      ctx.save()
      ctx.beginPath()
      ctx.roundRect(x + 9, y + 9, side, side, 16)
      ctx.clip()
      ctx.drawImage(photo, x + 9, y + 9, side, side)
      ctx.restore()
    }

    const left = x + side + 28
    const middle = y + box / 2
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    if (columns === 1) {
      ctx.fillStyle = GREEN
      const price = fit(ctx, item.price, 330, 54, 34, 800)
      const priceWidth = ctx.measureText(price).width
      ctx.fillText(price, x + columnWidth - 26 - priceWidth, middle)
      const signWidth = item.sign
        ? drawSign(ctx, item.sign, x + columnWidth - 40 - priceWidth, middle) + 14
        : 0
      ctx.fillStyle = INK
      ctx.fillText(
        fit(ctx, item.name, columnWidth - side - priceWidth - signWidth - 80, 50, 30, 600),
        left,
        middle,
      )
    } else {
      const width = columnWidth - side - 44
      ctx.fillStyle = INK
      ctx.fillText(fit(ctx, item.name, width, 32, 22, 600), left, middle - box * 0.21)
      const low = middle + box * 0.22
      const signWidth = item.sign ? drawSign(ctx, item.sign, left + width, low) + 10 : 0
      ctx.fillStyle = GREEN
      ctx.fillText(fit(ctx, item.price, width - signWidth, 38, 26, 800), left, low)
    }
  })

  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = GREEN
  text.footer.forEach((line, i) => {
    ctx.fillText(fit(ctx, line, 1000, 40, 26, 700), POSTER_WIDTH / 2, bottom + 58 + i * 58)
  })

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('no picture'))), 'image/jpeg', 0.92),
  )
}
