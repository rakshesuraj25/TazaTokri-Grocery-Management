import { publicAddress } from '@/lib/api'
import { todayIST, toISTDay } from '@/lib/dates'

export interface ExpectedVegetableImage {
  nameEn: string
  slug: string
}

export const EXPECTED_VEGETABLE_DISPLAY_NAMES = [
  'Amaranth (Math)',
  'Amla (Avla)',
  'Ash Gourd (Kohala)',
  'Baby Corn',
  'Bajji Chilli (Bhavnagri)',
  'Banana Flower (Kelphul)',
  'Bathua (Chakvat)',
  'Beetroot',
  'Bitter Gourd (Karela)',
  'Bottle Gourd (Dudhi)',
  'Brinjal (Vangi)',
  'Broccoli',
  'Button Mushroom',
  'Cabbage',
  'Capsicum',
  'Carrot (Gajar)',
  'Cauliflower',
  'Cherry Tomato',
  'Cluster Beans (Gawar)',
  'Coconut (Naral)',
  'Colocasia Leaves (Aluchi Pane)',
  'Colocasia Root (Arvi)',
  'Cucumber',
  'Curry Leaves',
  'Dill Leaves (Shepu)',
  'Double Beans',
  'Drumstick (Shevga)',
  'Fenugreek (Methi)',
  'Flat Beans (Ghevda)',
  'French Beans',
  'Fresh Coriander',
  'Fresh Turmeric',
  'Garlic (Lasun)',
  'Ginger (Ale)',
  'Gongura (Ambadi)',
  'Green Chickpeas (Harbhara)',
  'Green Chilli (Mirchi)',
  'Green Garlic',
  'Green Peas (Matar)',
  'Groundnut Pods',
  'Ivy Gourd (Tondli)',
  'Kohlrabi (Navalkol)',
  'Lemon (Limbu)',
  'Lettuce',
  'Long Beans (Chavli)',
  'Mint (Pudina)',
  'Mixed Sprouts',
  'Mustard Leaves (Sarson)',
  'Okra (Bhendi)',
  'Onion (Kanda)',
  'Pigeon Pea Pods (Tur)',
  'Pointed Gourd (Parval)',
  'Potato (Batata)',
  'Pumpkin (Bhopla)',
  'Purslane (Ghol)',
  'Radish (Mula)',
  'Raw Banana (Kaccha Kela)',
  'Raw Jackfruit (Phanas)',
  'Raw Mango (Kairi)',
  'Raw Papaya',
  'Red Cabbage',
  'Red Capsicum',
  'Ridge Gourd (Dodka)',
  'Round Gourd (Dhemse)',
  'Snake Gourd (Padwal)',
  'Sorrel Leaves (Chuka)',
  'Spinach (Palak)',
  'Spiny Gourd (Kartoli)',
  'Sponge Gourd (Ghosale)',
  'Spring Onion',
  'Sprouted Chana',
  'Sprouted Matki',
  'Sprouted Moong',
  'Sweet Corn',
  'Sweet Potato (Ratale)',
  'Tomato',
  'Turnip (Shalgam)',
  'Yam (Suran)',
  'Yellow Capsicum',
  'Zucchini',
] as const

/**
 * Converts an English vegetable name into a deterministic filename slug:
 * lowercase -> remove any parenthesis and its content -> strip other punctuation ->
 * trim -> replace spaces with hyphens.
 *
 * Examples:
 * - "Bottle Gourd (Dudhi)" -> "bottle-gourd"
 * - "Fresh Coriander" -> "fresh-coriander"
 * - "Green Chilli (Mirchi)" -> "green-chilli"
 */
export function vegetableSlug(nameEn?: string | null): string {
  return (nameEn ?? '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
}

/** The shop's own photo of a vegetable: the server puts the time it was taken at the end of the address. */
const OWN_PHOTO = /^\/api\/public\/vegetables\/\d+\/photo\?v=(\d+)$/

/** When the shop took its own photo; null for every other photo. */
export function ownPhotoTakenAt(imageUrl?: string | null): Date | null {
  const time = OWN_PHOTO.exec(imageUrl ?? '')?.[1]
  return time ? new Date(Number(time)) : null
}

export function isPhotoOfToday(imageUrl?: string | null): boolean {
  const taken = ownPhotoTakenAt(imageUrl)
  return taken !== null && toISTDay(taken) === todayIST()
}

/**
 * Resolves the image path for a vegetable:
 * - Uses the shop's own photo, which is on the server, when there is one.
 * - Ignores any explicit URL containing `commons.wikimedia.org` (legacy seeded data).
 * - Uses `explicitUrl` if it is a non-empty path starting with `/vegetables/` or `https://`.
 * - Otherwise returns `/vegetables/<slug>.jpg`.
 */
export function resolveVegetableImage(nameEn?: string | null, explicitUrl?: string | null): string {
  const trimmedUrl = (explicitUrl ?? '').trim()
  if (OWN_PHOTO.test(trimmedUrl)) return publicAddress(trimmedUrl)
  if (
    trimmedUrl.length > 0 &&
    !trimmedUrl.toLowerCase().includes('commons.wikimedia.org') &&
    (trimmedUrl.startsWith('/vegetables/') || trimmedUrl.startsWith('https://'))
  ) {
    return trimmedUrl
  }

  const slug = vegetableSlug(nameEn)
  return slug ? `/vegetables/${slug}.jpg` : ''
}

export const EXPECTED_VEGETABLE_IMAGES: readonly ExpectedVegetableImage[] =
  EXPECTED_VEGETABLE_DISPLAY_NAMES.map((nameEn) => ({
    nameEn,
    slug: vegetableSlug(nameEn),
  }))

const OWN_PHOTOS = new Map(
  EXPECTED_VEGETABLE_IMAGES.map(({ slug }) => [
    `/vegetables/${slug}.jpg`,
    `/vegetables/small/${slug}.jpg 400w, /vegetables/${slug}.jpg 600w`,
  ]),
)

/** Our own photos also exist in phone size (`npm run images:small`); the browser picks the one it needs. */
export function vegetableImageSizes(url: string): string | undefined {
  return OWN_PHOTOS.get(url)
}
