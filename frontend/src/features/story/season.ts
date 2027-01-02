import type { PublicVegetable } from '@/features/catalog/types'
import { vegetableSlug } from '@/features/catalog/vegetableImages'

export type Season = 'winter' | 'summer' | 'rainy'

/** The seasons as the farms of Maharashtra live them: hivala, unhala and pavsala. */
export function seasonOf(day: string): Season {
  const month = Number(day.slice(5, 7))
  if (month >= 11 || month <= 2) return 'winter'
  return month <= 5 ? 'summer' : 'rainy'
}

/** What grows best then, the most typical first. Names of the photos. */
const GROWS: Record<Season, readonly string[]> = {
  winter: [
    'green-chickpeas',
    'green-peas',
    'carrot',
    'fenugreek',
    'pigeon-pea-pods',
    'green-garlic',
    'flat-beans',
    'cauliflower',
    'spinach',
    'radish',
    'spring-onion',
    'beetroot',
    'fresh-turmeric',
  ],
  summer: [
    'raw-mango',
    'raw-jackfruit',
    'drumstick',
    'cluster-beans',
    'okra',
    'ivy-gourd',
    'cucumber',
    'bottle-gourd',
    'snake-gourd',
    'mint',
    'lemon',
    'pumpkin',
  ],
  rainy: [
    'colocasia-leaves',
    'sweet-corn',
    'spiny-gourd',
    'bitter-gourd',
    'ridge-gourd',
    'amaranth',
    'sponge-gourd',
    'snake-gourd',
    'groundnut-pods',
    'okra',
    'cucumber',
    'pumpkin',
  ],
}

/** Fewer than this make no shelf. */
const ENOUGH = 3
const MOST = 8

/** The vegetables of this season that are in stock, or none when there are only one or two. */
export function seasonVegetables(
  vegetables: ReadonlyMap<string, PublicVegetable>,
  day: string,
): PublicVegetable[] {
  const found = GROWS[seasonOf(day)]
    .map((slug) => vegetables.get(slug))
    .filter((v): v is PublicVegetable => v !== undefined && v.inStock)
  return found.length < ENOUGH ? [] : found.slice(0, MOST)
}

/** Vegetables whose village or farmer the shop wrote down. */
export const withOrigin = (vegetables: PublicVegetable[]) =>
  vegetables.filter((v) => v.inStock && v.cameFrom && vegetableSlug(v.nameEn) !== '')
