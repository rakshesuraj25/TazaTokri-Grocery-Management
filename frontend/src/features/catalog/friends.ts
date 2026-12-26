import type { PublicVegetable } from './types'
import { mixKinds } from './shopHelpers'
import { vegetableSlug } from './vegetableImages'

/** Where the face, the arms and the feet go on a picture in `public/friends`, in points of that picture. */
export interface FriendShape {
  /** Width and height of the picture. */
  size: readonly [number, number]
  /** The middle between the eyes, and how big the face is: smaller on a thin vegetable. */
  face: readonly [x: number, y: number, size: number]
  /** The left edge, the right edge, and how far down the shoulders are. */
  arms: readonly [left: number, right: number, down: number]
  feet: readonly [readonly [number, number], readonly [number, number]]
}

/** Vegetables that can come alive: cut out of our own photos, by the name of the photo. */
export const FRIENDS: Record<string, FriendShape | undefined> = {
  amaranth: {
    size: [195, 198],
    face: [101, 99, 1],
    arms: [16, 187, 107],
    feet: [
      [88, 186],
      [107, 186],
    ],
  },
  beetroot: {
    size: [174, 222],
    face: [99, 138, 1],
    arms: [30, 166, 155],
    feet: [
      [89, 210],
      [125, 215],
    ],
  },
  'bitter-gourd': {
    size: [89, 248],
    face: [45, 114, 0.7],
    arms: [10, 80, 154],
    feet: [
      [38, 233],
      [56, 228],
    ],
  },
  'bottle-gourd': {
    size: [83, 248],
    face: [45, 129, 0.7],
    arms: [8, 76, 164],
    feet: [
      [27, 240],
      [54, 240],
    ],
  },
  brinjal: {
    size: [131, 248],
    face: [66, 139, 1],
    arms: [7, 123, 169],
    feet: [
      [49, 237],
      [83, 235],
    ],
  },
  cabbage: {
    size: [197, 195],
    face: [99, 98, 1],
    arms: [6, 190, 105],
    feet: [
      [84, 188],
      [118, 185],
    ],
  },
  capsicum: {
    size: [179, 216],
    face: [89, 108, 1],
    arms: [8, 172, 117],
    feet: [
      [68, 208],
      [111, 204],
    ],
  },
  carrot: {
    size: [52, 248],
    face: [26, 89, 0.55],
    arms: [8, 44, 124],
    feet: [
      [21, 215],
      [39, 209],
    ],
  },
  cauliflower: {
    size: [212, 172],
    face: [109, 86, 1],
    arms: [16, 203, 93],
    feet: [
      [77, 165],
      [127, 165],
    ],
  },
  'cluster-beans': {
    size: [212, 160],
    face: [107, 80, 1],
    arms: [23, 198, 86],
    feet: [
      [86, 150],
      [104, 145],
    ],
  },
  cucumber: {
    size: [91, 248],
    face: [42, 104, 0.81],
    arms: [7, 82, 149],
    feet: [
      [36, 241],
      [61, 238],
    ],
  },
  'curry-leaves': {
    size: [196, 197],
    face: [100, 99, 1],
    arms: [54, 150, 106],
    feet: [
      [88, 187],
      [106, 188],
    ],
  },
  'dill-leaves': {
    size: [185, 208],
    face: [111, 104, 1],
    arms: [55, 166, 112],
    feet: [
      [88, 201],
      [106, 197],
    ],
  },
  drumstick: {
    size: [129, 248],
    face: [68, 119, 1],
    arms: [16, 117, 149],
    feet: [
      [37, 241],
      [83, 238],
    ],
  },
  fenugreek: {
    size: [202, 191],
    face: [98, 96, 1],
    arms: [7, 191, 103],
    feet: [
      [93, 181],
      [118, 181],
    ],
  },
  'french-beans': {
    size: [193, 200],
    face: [99, 100, 1],
    arms: [42, 156, 108],
    feet: [
      [85, 182],
      [137, 179],
    ],
  },
  'fresh-coriander': {
    size: [197, 196],
    face: [91, 98, 1],
    arms: [13, 159, 106],
    feet: [
      [87, 188],
      [112, 185],
    ],
  },
  garlic: {
    size: [182, 212],
    face: [91, 127, 1],
    arms: [9, 175, 140],
    feet: [
      [73, 203],
      [109, 203],
    ],
  },
  ginger: {
    size: [194, 199],
    face: [100, 100, 1],
    arms: [14, 185, 107],
    feet: [
      [80, 192],
      [118, 183],
    ],
  },
  'green-chilli': {
    size: [206, 187],
    face: [103, 94, 1],
    arms: [26, 179, 101],
    feet: [
      [79, 171],
      [131, 157],
    ],
  },
  'green-peas': {
    size: [112, 248],
    face: [57, 124, 1],
    arms: [7, 105, 159],
    feet: [
      [42, 239],
      [71, 239],
    ],
  },
  lemon: {
    size: [192, 200],
    face: [96, 100, 1],
    arms: [7, 185, 108],
    feet: [
      [75, 191],
      [117, 191],
    ],
  },
  mint: {
    size: [203, 190],
    face: [98, 95, 1],
    arms: [15, 187, 103],
    feet: [
      [92, 180],
      [110, 179],
    ],
  },
  okra: {
    size: [193, 200],
    face: [93, 100, 1],
    arms: [23, 170, 108],
    feet: [
      [91, 173],
      [113, 165],
    ],
  },
  onion: {
    size: [184, 210],
    face: [91, 116, 1],
    arms: [8, 175, 130],
    feet: [
      [80, 197],
      [119, 203],
    ],
  },
  potato: {
    size: [169, 228],
    face: [84, 114, 1],
    arms: [7, 162, 123],
    feet: [
      [72, 219],
      [110, 219],
    ],
  },
  pumpkin: {
    size: [203, 190],
    face: [101, 95, 1],
    arms: [7, 196, 103],
    feet: [
      [78, 180],
      [128, 182],
    ],
  },
  radish: {
    size: [90, 248],
    face: [56, 117, 0.55],
    arms: [44, 67, 149],
    feet: [
      [54, 212],
      [72, 76],
    ],
  },
  'raw-banana': {
    size: [188, 205],
    face: [84, 103, 1],
    arms: [9, 165, 111],
    feet: [
      [75, 170],
      [100, 194],
    ],
  },
  spinach: {
    size: [198, 195],
    face: [99, 98, 1],
    arms: [20, 182, 105],
    feet: [
      [90, 185],
      [108, 188],
    ],
  },
  'spring-onion': {
    size: [145, 248],
    face: [69, 124, 1],
    arms: [30, 111, 154],
    feet: [
      [56, 231],
      [87, 222],
    ],
  },
  'sweet-corn': {
    size: [85, 248],
    face: [43, 124, 0.79],
    arms: [6, 76, 159],
    feet: [
      [31, 236],
      [50, 239],
    ],
  },
  'sweet-potato': {
    size: [96, 248],
    face: [55, 112, 0.75],
    arms: [26, 85, 149],
    feet: [
      [19, 241],
      [37, 231],
    ],
  },
  tomato: {
    size: [198, 194],
    face: [99, 97, 1],
    arms: [7, 191, 105],
    feet: [
      [78, 185],
      [120, 186],
    ],
  },
  yam: {
    size: [197, 196],
    face: [97, 98, 1],
    arms: [7, 186, 106],
    feet: [
      [72, 187],
      [117, 185],
    ],
  },
}

/** Who comes to greet: this person's favourites first, then what they usually buy, then everything else. */
export function friendsFor(
  vegetables: PublicVegetable[],
  favouriteIds: string[],
  usual: PublicVegetable[] = [],
): PublicVegetable[] {
  const canCome = vegetables.filter((v) => FRIENDS[vegetableSlug(v.nameEn)])
  const isFavourite = (v: PublicVegetable) => favouriteIds.includes(String(v.id))
  const isUsual = (v: PublicVegetable) => usual.some((u) => u.id === v.id)
  return [
    ...canCome.filter(isFavourite),
    ...canCome.filter((v) => isUsual(v) && !isFavourite(v)),
    ...mixKinds(canCome.filter((v) => !isUsual(v) && !isFavourite(v))),
  ]
}
