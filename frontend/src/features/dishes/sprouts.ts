/**
 * Sprouts that the shop can sell, by the name of their photo, with their name in the catalog. They stand on the shelf in
 * this order; the one that has only a drawing comes last.
 */
export const SPROUTS = {
  'sprouted-moong': 'Sprouted Moong',
  'mixed-sprouts': 'Mixed Sprouts',
  'sprouted-chana': 'Sprouted Chana',
  'sprouted-matki': 'Sprouted Matki',
} as const

export type SproutSlug = keyof typeof SPROUTS
export const SPROUT_SLUGS = Object.keys(SPROUTS) as SproutSlug[]
