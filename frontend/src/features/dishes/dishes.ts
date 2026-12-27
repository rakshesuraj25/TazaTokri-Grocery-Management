import type { LocalizedNames } from '@/hooks/useVegetableName'

/**
 * A vegetable in a dish, by the name of its photo, and how much of it four people need: in kilos, and in bunches or
 * pieces for a shop that sells it that way.
 */
export type DishPart = readonly [slug: string, kilos: number, pieces: number]

export interface Dish extends LocalizedNames {
  id: string
  nameMr: string
  nameHi: string
  /** Other words people type when they look for it. */
  words: string
  /** The vegetables it is made of, the most important one first. */
  parts: readonly DishPart[]
  /** What most kitchens have already: offered, but not chosen for the customer. */
  small: readonly DishPart[]
  /** The months (1 to 12) in which people cook it. Left out: the whole year. */
  months?: readonly number[]
  /** Only on these days of the year, for a festival. */
  days?: readonly [from: string, to: string]
}

const CHILLI: DishPart = ['green-chilli', 0.05, 4]
const CORIANDER: DishPart = ['fresh-coriander', 0.1, 1]
const CURRY_LEAVES: DishPart = ['curry-leaves', 0.05, 1]
const GARLIC: DishPart = ['garlic', 0.05, 1]
const GINGER: DishPart = ['ginger', 0.05, 1]
const LEMON: DishPart = ['lemon', 0.1, 2]

const WINTER = [11, 12, 1, 2]
const RAINY = [6, 7, 8, 9]

/**
 * Home cooking of this region and the vegetables for it. The amounts are what a family of four usually takes; every
 * one can be changed or left out before it goes in the cart. Prices are never here: they come from today's list.
 */
export const DISHES: readonly Dish[] = [
  {
    id: 'pohe',
    nameEn: 'Kanda batata pohe',
    nameMr: 'कांदा-बटाटा पोहे',
    nameHi: 'प्याज़-आलू पोहा',
    words: 'poha breakfast nashta नाश्ता पोहा पोहे',
    parts: [
      ['onion', 0.25, 2],
      ['potato', 0.25, 2],
    ],
    small: [CHILLI, CURRY_LEAVES, CORIANDER, LEMON],
  },
  {
    id: 'batata-bhaji',
    nameEn: 'Batata bhaji',
    nameMr: 'बटाट्याची भाजी',
    nameHi: 'आलू की सब्ज़ी',
    words: 'aloo sabzi sabji potato बटाटा भाजी',
    parts: [
      ['potato', 0.5, 5],
      ['onion', 0.25, 2],
    ],
    small: [CHILLI, CURRY_LEAVES, CORIANDER, GINGER],
  },
  {
    id: 'pav-bhaji',
    nameEn: 'Pav bhaji',
    nameMr: 'पाव भाजी',
    nameHi: 'पाव भाजी',
    words: 'pao bhaji pavbhaji',
    parts: [
      ['potato', 0.5, 5],
      ['tomato', 0.5, 5],
      ['onion', 0.5, 4],
      ['capsicum', 0.25, 2],
      ['green-peas', 0.25, 1],
      ['cauliflower', 0.25, 1],
    ],
    small: [GARLIC, CORIANDER, LEMON],
  },
  {
    id: 'bharli-vangi',
    nameEn: 'Bharli vangi',
    nameMr: 'भरली वांगी',
    nameHi: 'भरवां बैंगन',
    words: 'stuffed brinjal bharwa baingan',
    parts: [
      ['brinjal', 0.5, 8],
      ['onion', 0.25, 2],
    ],
    small: [CORIANDER, GARLIC, CHILLI],
  },
  {
    id: 'bharit',
    nameEn: 'Vangyache bharit',
    nameMr: 'वांग्याचे भरीत',
    nameHi: 'बैंगन का भरता',
    words: 'baingan bharta brinjal vangi',
    parts: [
      ['brinjal', 0.75, 2],
      ['onion', 0.25, 2],
      ['tomato', 0.25, 2],
    ],
    small: [CHILLI, GARLIC, CORIANDER],
  },
  {
    id: 'palak-paneer',
    nameEn: 'Palak paneer',
    nameMr: 'पालक पनीर',
    nameHi: 'पालक पनीर',
    words: 'spinach',
    parts: [
      ['spinach', 0.5, 2],
      ['onion', 0.25, 2],
      ['tomato', 0.25, 2],
    ],
    small: [GINGER, GARLIC, CHILLI],
  },
  {
    id: 'dal-palak',
    nameEn: 'Dal palak',
    nameMr: 'डाळ-पालक',
    nameHi: 'दाल पालक',
    words: 'daal spinach dal',
    parts: [
      ['spinach', 0.25, 1],
      ['tomato', 0.25, 2],
    ],
    small: [GARLIC, CHILLI, CURRY_LEAVES],
  },
  {
    id: 'methi',
    nameEn: 'Methi bhaji',
    nameMr: 'मेथीची भाजी',
    nameHi: 'मेथी की सब्ज़ी',
    words: 'fenugreek sabzi sabji',
    parts: [
      ['fenugreek', 0.5, 2],
      ['onion', 0.25, 2],
    ],
    small: [GARLIC, CHILLI],
  },
  {
    id: 'bhendi',
    nameEn: 'Bhendi bhaji',
    nameMr: 'भेंडीची भाजी',
    nameHi: 'भिंडी की सब्ज़ी',
    words: 'bhindi okra lady finger sabzi sabji',
    parts: [
      ['okra', 0.5, 1],
      ['onion', 0.25, 2],
    ],
    small: [CHILLI, GARLIC],
  },
  {
    id: 'sambar',
    nameEn: 'Sambar',
    nameMr: 'सांबार',
    nameHi: 'सांभर',
    words: 'sambhar idli dosa इडली डोसा',
    parts: [
      ['tomato', 0.25, 2],
      ['onion', 0.25, 2],
      ['brinjal', 0.25, 3],
      ['pumpkin', 0.25, 1],
      ['carrot', 0.25, 2],
    ],
    small: [['drumstick', 0.2, 2], CURRY_LEAVES, CORIANDER, CHILLI],
  },
  {
    id: 'masale-bhat',
    nameEn: 'Masale bhat',
    nameMr: 'मसालेभात',
    nameHi: 'मसाला भात',
    words: 'pulao pulav rice veg biryani पुलाव',
    parts: [
      ['green-peas', 0.25, 1],
      ['potato', 0.25, 2],
      ['brinjal', 0.25, 3],
      ['carrot', 0.25, 2],
      ['onion', 0.25, 2],
    ],
    small: [CORIANDER, CURRY_LEAVES, GINGER, CHILLI],
  },
  {
    id: 'mix-veg',
    nameEn: 'Mix veg',
    nameMr: 'मिक्स भाजी',
    nameHi: 'मिक्स वेज',
    words: 'mixed vegetables sabzi sabji',
    parts: [
      ['cauliflower', 0.25, 1],
      ['carrot', 0.25, 2],
      ['french-beans', 0.25, 1],
      ['green-peas', 0.25, 1],
      ['potato', 0.25, 2],
      ['capsicum', 0.25, 2],
    ],
    small: [GINGER, GARLIC, CORIANDER],
  },
  {
    id: 'kobi',
    nameEn: 'Kobi bhaji',
    nameMr: 'कोबीची भाजी',
    nameHi: 'पत्ता गोभी की सब्ज़ी',
    words: 'cabbage patta gobhi sabzi sabji',
    parts: [
      ['cabbage', 0.5, 1],
      ['green-peas', 0.25, 1],
    ],
    small: [CHILLI, CURRY_LEAVES, CORIANDER],
  },
  {
    id: 'aloo-gobi',
    nameEn: 'Aloo gobi',
    nameMr: 'फ्लॉवर-बटाटा भाजी',
    nameHi: 'आलू गोभी',
    words: 'flower batata cauliflower gobhi',
    parts: [
      ['cauliflower', 0.5, 1],
      ['potato', 0.25, 3],
      ['tomato', 0.25, 2],
    ],
    small: [GINGER, CHILLI, CORIANDER],
  },
  {
    id: 'matar-usal',
    nameEn: 'Matar usal',
    nameMr: 'मटार उसळ',
    nameHi: 'मटर की सब्ज़ी',
    words: 'mutter peas matar paneer',
    parts: [
      ['green-peas', 0.5, 2],
      ['onion', 0.25, 2],
      ['tomato', 0.25, 2],
      ['potato', 0.25, 2],
    ],
    small: [GINGER, GARLIC, CORIANDER],
    months: [...WINTER, 3],
  },
  {
    id: 'gajar-halwa',
    nameEn: 'Gajar halwa',
    nameMr: 'गाजर हलवा',
    nameHi: 'गाजर का हलवा',
    words: 'carrot sweet halva',
    parts: [['carrot', 1, 8]],
    small: [],
    months: WINTER,
  },
  {
    id: 'tomato-soup',
    nameEn: 'Tomato soup',
    nameMr: 'टोमॅटो सूप',
    nameHi: 'टमाटर सूप',
    words: 'tamatar',
    parts: [
      ['tomato', 0.75, 7],
      ['carrot', 0.25, 1],
      ['onion', 0.25, 1],
    ],
    small: [['beetroot', 0.25, 1], GARLIC, GINGER],
    months: [...WINTER, ...RAINY],
  },
  {
    id: 'koshimbir',
    nameEn: 'Koshimbir (salad)',
    nameMr: 'कोशिंबीर',
    nameHi: 'सलाद',
    words: 'kachumber raita कचूमर',
    parts: [
      ['cucumber', 0.5, 2],
      ['tomato', 0.25, 2],
      ['carrot', 0.25, 2],
      ['onion', 0.25, 1],
    ],
    small: [LEMON, CORIANDER, CHILLI],
  },
  {
    id: 'upvas',
    nameEn: 'Upvas batata ratale',
    nameMr: 'उपवासाची बटाटा-रताळे भाजी',
    nameHi: 'व्रत के आलू-शकरकंद',
    words: 'fast vrat upwas sweet potato उपवास व्रत',
    parts: [
      ['potato', 0.5, 4],
      ['sweet-potato', 0.5, 3],
    ],
    small: [CHILLI, LEMON],
  },
  {
    id: 'kanda-bhaji',
    nameEn: 'Kanda bhaji',
    nameMr: 'कांदा भजी',
    nameHi: 'प्याज़ के पकौड़े',
    words: 'pakoda pakora bhajji onion',
    parts: [['onion', 0.5, 4]],
    small: [CHILLI, CORIANDER, CURRY_LEAVES],
    months: RAINY,
  },
  {
    id: 'batata-vada',
    nameEn: 'Batata vada',
    nameMr: 'बटाटा वडा',
    nameHi: 'बटाटा वड़ा',
    words: 'vada pav wada aloo bonda',
    parts: [['potato', 0.5, 5]],
    small: [CHILLI, GARLIC, GINGER, CORIANDER, CURRY_LEAVES],
  },
  {
    id: 'bhogi',
    nameEn: 'Bhogi bhaji',
    nameMr: 'भोगीची भाजी',
    nameHi: 'भोगी की सब्ज़ी',
    words: 'sankranti संक्रांत संक्रांति',
    parts: [
      ['brinjal', 0.25, 3],
      ['carrot', 0.25, 2],
      ['green-peas', 0.25, 1],
      ['potato', 0.25, 2],
      ['flat-beans', 0.25, 1],
      ['green-chickpeas', 0.25, 1],
    ],
    small: [CHILLI, CORIANDER],
    days: ['01-08', '01-15'],
  },
  {
    id: 'dudhi',
    nameEn: 'Dudhi bhaji',
    nameMr: 'दुधी भोपळ्याची भाजी',
    nameHi: 'लौकी की सब्ज़ी',
    words: 'lauki bottle gourd sabzi sabji',
    parts: [
      ['bottle-gourd', 0.5, 1],
      ['tomato', 0.25, 2],
    ],
    small: [CHILLI, GINGER, CORIANDER],
  },
  {
    id: 'karela',
    nameEn: 'Karela bhaji',
    nameMr: 'कारल्याची भाजी',
    nameHi: 'करेले की सब्ज़ी',
    words: 'karle bitter gourd sabzi sabji',
    parts: [
      ['bitter-gourd', 0.5, 5],
      ['onion', 0.25, 2],
    ],
    small: [GARLIC, CHILLI],
  },
  {
    id: 'gavar',
    nameEn: 'Gavar bhaji',
    nameMr: 'गवारीची भाजी',
    nameHi: 'ग्वार फली की सब्ज़ी',
    words: 'guar gawar cluster beans sabzi sabji',
    parts: [
      ['cluster-beans', 0.5, 1],
      ['potato', 0.25, 2],
    ],
    small: [GARLIC, CHILLI],
  },
  {
    id: 'green-chutney',
    nameEn: 'Green chutney',
    nameMr: 'हिरवी चटणी',
    nameHi: 'हरी चटनी',
    words: 'pudina mint hirvi hari sandwich',
    parts: [['mint', 0.1, 1], CORIANDER],
    small: [CHILLI, LEMON, GINGER],
  },
  {
    id: 'shepu',
    nameEn: 'Shepu bhaji',
    nameMr: 'शेपूची भाजी',
    nameHi: 'सोया साग',
    words: 'dill suva',
    parts: [['dill-leaves', 0.5, 2]],
    small: [GARLIC, CHILLI],
  },
  {
    id: 'math',
    nameEn: 'Math bhaji',
    nameMr: 'माठाची भाजी',
    nameHi: 'चौलाई की सब्ज़ी',
    words: 'amaranth chaulai rajgira sabzi sabji',
    parts: [
      ['amaranth', 0.5, 2],
      ['onion', 0.25, 2],
    ],
    small: [GARLIC, CHILLI],
  },
  {
    id: 'fried-rice',
    nameEn: 'Veg fried rice',
    nameMr: 'व्हेज फ्राईड राईस',
    nameHi: 'वेज फ्राइड राइस',
    words: 'noodles hakka chinese नूडल्स',
    parts: [
      ['carrot', 0.25, 2],
      ['capsicum', 0.25, 2],
      ['french-beans', 0.25, 1],
      ['cabbage', 0.25, 1],
      ['spring-onion', 0.25, 1],
    ],
    small: [GARLIC, GINGER, CHILLI],
  },
]
