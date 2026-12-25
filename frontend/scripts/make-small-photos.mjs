/**
 * Makes the phone-size copy of every photo in public/vegetables and puts it in public/vegetables/small.
 * Phones and small cards load that one, so the shop opens with about a third of the data.
 *
 * Run it after adding or replacing a photo:  npm run images:small
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const WIDTH = 400
const QUALITY = 0.74
const photoDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  'public',
  'vegetables',
)
const smallDir = path.join(photoDir, 'small')

const names = fs.readdirSync(photoDir).filter((name) => name.endsWith('.jpg'))
fs.mkdirSync(smallDir, { recursive: true })

const browser = await chromium.launch()
const page = await browser.newPage()
let bigBytes = 0
let smallBytes = 0

for (const name of names) {
  const big = fs.readFileSync(path.join(photoDir, name))
  const dataUrl = await page.evaluate(
    async ([src, width, quality]) => {
      const photo = new Image()
      photo.src = src
      await photo.decode()
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = width
      const draw = canvas.getContext('2d')
      draw.imageSmoothingQuality = 'high'
      draw.drawImage(photo, 0, 0, width, width)
      return canvas.toDataURL('image/jpeg', quality)
    },
    [`data:image/jpeg;base64,${big.toString('base64')}`, WIDTH, QUALITY],
  )
  const small = Buffer.from(dataUrl.split(',')[1], 'base64')
  fs.writeFileSync(path.join(smallDir, name), small)
  bigBytes += big.length
  smallBytes += small.length
}

await browser.close()
const kb = (bytes) => `${Math.round(bytes / 1024)} KB`
console.log(`${names.length} small photos written: ${kb(bigBytes)} -> ${kb(smallBytes)}`)
