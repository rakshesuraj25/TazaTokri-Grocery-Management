/**
 * Makes the phone-size copy of every photo of a vegetable (public/vegetables) and of a dish (public/dishes) and puts it
 * in the folder "small" beside it. Phones and cards load that one, so the shop opens with about a third of the data.
 *
 * Run it after adding or replacing a photo:  npm run images:small
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const QUALITY = 0.74
const FOLDERS = [
  { folder: 'vegetables', ending: '.jpg', type: 'image/jpeg', width: 400, height: 400 },
  { folder: 'dishes', ending: '.webp', type: 'image/webp', width: 400, height: 300 },
]
const publicDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public')
const kb = (bytes) => `${Math.round(bytes / 1024)} KB`

const browser = await chromium.launch()
const page = await browser.newPage()

for (const { folder, ending, type, width, height } of FOLDERS) {
  const photoDir = path.join(publicDir, folder)
  const smallDir = path.join(photoDir, 'small')
  const names = fs.readdirSync(photoDir).filter((name) => name.endsWith(ending))
  fs.mkdirSync(smallDir, { recursive: true })
  let bigBytes = 0
  let smallBytes = 0

  for (const name of names) {
    const big = fs.readFileSync(path.join(photoDir, name))
    const dataUrl = await page.evaluate(
      async ([src, type, width, height, quality]) => {
        const photo = new Image()
        photo.src = src
        await photo.decode()
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const draw = canvas.getContext('2d')
        draw.imageSmoothingQuality = 'high'
        draw.drawImage(photo, 0, 0, width, height)
        return canvas.toDataURL(type, quality)
      },
      [`data:${type};base64,${big.toString('base64')}`, type, width, height, QUALITY],
    )
    const small = Buffer.from(dataUrl.split(',')[1], 'base64')
    fs.writeFileSync(path.join(smallDir, name), small)
    bigBytes += big.length
    smallBytes += small.length
  }
  console.log(`${folder}: ${names.length} small photos, ${kb(bigBytes)} -> ${kb(smallBytes)}`)
}

await browser.close()
