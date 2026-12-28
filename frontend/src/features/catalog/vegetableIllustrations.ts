/**
 * Distinct, consistent inline-SVG line illustrations for every vegetable we know.
 * Every entry shares a 120x120 coordinate space, clean rounded strokes, and zero fill,
 * tinted by the category colour wash at render time.
 */

export interface IllustrationPath {
  d: string
  opacity?: number
  strokeWidth?: number
}

export interface VegetableIllustrationSpec {
  slug: string
  /** True if silhouette is close to siblings and relies on the visible label at small sizes. */
  needsLabelEmphasis?: boolean
  paths: readonly IllustrationPath[]
}

const GENERIC_LEAF_ILLUSTRATION: VegetableIllustrationSpec = {
  slug: 'generic-leaf',
  needsLabelEmphasis: true,
  paths: [
    { d: 'M60 98V52' },
    { d: 'M60 78C36 78 26 60 28 34C54 34 60 52 60 78Z' },
    { d: 'M60 66C60 40 72 22 94 22C94 48 80 66 60 66Z' },
    { d: 'M60 60L82 36M60 68L40 48', opacity: 0.65, strokeWidth: 2.5 },
  ],
}

export const VEGETABLE_ILLUSTRATIONS: Readonly<Record<string, VegetableIllustrationSpec>> = {
  // --- Leafy Greens ---
  'fresh-coriander': {
    slug: 'fresh-coriander',
    paths: [
      { d: 'M52 102L58 64M68 102L62 64M46 78H74' },
      { d: 'M42 54C30 52 24 40 32 32C36 28 44 30 46 36C48 26 58 24 62 32C66 26 78 26 82 36C90 36 94 48 84 56C78 60 70 58 64 56' },
      { d: 'M58 64L42 42M60 64V34M62 64L78 44', opacity: 0.7, strokeWidth: 2.6 },
    ],
  },
  spinach: {
    slug: 'spinach',
    paths: [
      { d: 'M60 102V64M48 98L56 72M72 98L64 72' },
      { d: 'M60 64C42 64 34 46 44 28C52 18 68 18 76 28C86 46 78 64 60 64Z' },
      { d: 'M44 68C28 66 22 52 28 40C34 32 42 36 44 46' },
      { d: 'M76 68C92 66 98 52 92 40C86 32 78 36 76 46' },
      { d: 'M60 62V30M60 48L50 38M60 44L70 34', opacity: 0.65, strokeWidth: 2.5 },
    ],
  },
  fenugreek: {
    slug: 'fenugreek',
    paths: [
      { d: 'M60 102V54M48 96L58 70M72 96L62 70' },
      { d: 'M60 42C52 42 48 34 52 26C56 20 64 20 68 26C72 34 68 42 60 42Z' },
      { d: 'M48 52C38 56 28 50 30 40C32 32 42 32 48 40Z' },
      { d: 'M72 52C82 56 92 50 90 40C88 32 78 32 72 40Z' },
      { d: 'M42 74C32 76 26 70 28 62C34 58 42 62 46 68' },
      { d: 'M78 74C88 76 94 70 92 62C86 58 78 62 74 68' },
    ],
  },
  mint: {
    slug: 'mint',
    paths: [
      { d: 'M60 102V28' },
      { d: 'M60 44C48 32 48 20 60 16C72 20 72 32 60 44Z' },
      { d: 'M60 62C42 62 32 54 34 42C42 38 52 44 60 56' },
      { d: 'M60 62C78 62 88 54 86 42C78 38 68 44 60 56' },
      { d: 'M60 82C40 84 30 76 32 64C42 62 50 68 60 76' },
      { d: 'M60 82C80 84 90 76 88 64C78 62 70 68 60 76' },
    ],
  },
  amaranth: {
    slug: 'amaranth',
    needsLabelEmphasis: true,
    paths: [
      { d: 'M60 102V60M50 96L56 74M70 96L64 74' },
      { d: 'M60 60C38 58 32 40 42 24C50 16 70 16 78 24C88 40 82 58 60 60Z' },
      { d: 'M60 56V26M60 44L48 34M60 44L72 34M60 52L46 46M60 52L74 46', opacity: 0.7, strokeWidth: 2.5 },
    ],
  },
  'dill-leaves': {
    slug: 'dill-leaves',
    needsLabelEmphasis: true,
    paths: [
      { d: 'M54 102L60 64M66 102L60 64M48 84H72' },
      { d: 'M60 64V24M60 58L32 34M60 58L88 34M60 46L38 24M60 46L82 24' },
      { d: 'M38 40L24 38M46 32L32 22M82 40L96 38M74 32L88 22', opacity: 0.75, strokeWidth: 2.6 },
    ],
  },
  'curry-leaves': {
    slug: 'curry-leaves',
    paths: [
      { d: 'M60 102C60 74 62 46 66 20' },
      { d: 'M64 34C50 30 42 22 46 16C54 16 62 24 64 34Z' },
      { d: 'M63 48C46 46 36 38 40 30C50 30 58 38 63 48Z' },
      { d: 'M63 44C78 40 88 32 84 24C74 26 66 34 63 44Z' },
      { d: 'M61 66C44 64 34 56 38 48C48 48 56 56 61 66Z' },
      { d: 'M61 62C78 58 88 50 84 42C74 44 66 52 61 62Z' },
      { d: 'M60 82C46 80 38 74 42 66C50 66 56 72 60 82Z' },
      { d: 'M60 80C76 76 84 68 80 60C72 62 64 70 60 80Z' },
    ],
  },
  'spring-onion': {
    slug: 'spring-onion',
    paths: [
      { d: 'M46 98C38 98 34 90 38 80L46 22L52 80C56 90 54 98 46 98Z' },
      { d: 'M72 98C64 98 62 90 66 78L76 18L82 78C86 90 80 98 72 98Z' },
      { d: 'M42 98L38 106M48 98L48 106M68 98L66 106M76 98L78 106', opacity: 0.7, strokeWidth: 2.5 },
      { d: 'M46 64V36M75 60V32', opacity: 0.6, strokeWidth: 2.4 },
    ],
  },

  // --- Everyday Vegetables ---
  tomato: {
    slug: 'tomato',
    paths: [
      { d: 'M60 36C82 36 96 49 96 68C96 87 80 98 60 98C40 98 24 87 24 68C24 49 38 36 60 36Z' },
      { d: 'M60 36V20M46 34L60 40L74 34M42 44L60 40L78 44' },
      { d: 'M38 62C38 52 44 46 52 44', opacity: 0.65, strokeWidth: 2.6 },
    ],
  },
  brinjal: {
    slug: 'brinjal',
    paths: [
      { d: 'M62 34C74 36 82 54 80 74C78 90 68 100 54 98C40 96 34 82 40 62C44 46 50 34 62 34Z' },
      { d: 'M46 42L54 34L60 42L68 34L74 44M60 34C60 24 66 20 72 22' },
      { d: 'M48 76C48 64 52 54 56 48', opacity: 0.65, strokeWidth: 2.6 },
    ],
  },
  okra: {
    slug: 'okra',
    paths: [
      { d: 'M66 22C74 26 76 38 72 56C68 74 58 92 48 100C42 92 44 72 50 52C54 34 58 24 66 22Z' },
      { d: 'M58 26L68 28M68 22L74 14' },
      { d: 'M62 32C60 54 54 74 49 90', opacity: 0.7, strokeWidth: 2.5 },
    ],
  },
  cauliflower: {
    slug: 'cauliflower',
    paths: [
      { d: 'M36 58C28 48 34 34 46 34C48 22 68 20 74 32C86 32 92 46 84 58C88 68 78 76 66 74C56 78 44 74 36 58Z' },
      { d: 'M32 62C24 72 30 90 48 92L60 80L72 92C90 90 96 72 88 62' },
      { d: 'M48 48C54 44 62 46 66 52M48 60C54 58 62 60 66 64', opacity: 0.65, strokeWidth: 2.5 },
    ],
  },
  cabbage: {
    slug: 'cabbage',
    paths: [
      { d: 'M60 26C80 26 94 40 94 60C94 80 80 94 60 94C40 94 26 80 26 60C26 40 40 26 60 26Z' },
      { d: 'M34 74C38 54 52 42 74 40M86 72C78 56 64 50 44 56' },
      { d: 'M48 86C58 74 68 62 72 44', opacity: 0.7, strokeWidth: 2.6 },
    ],
  },
  'bottle-gourd': {
    slug: 'bottle-gourd',
    paths: [
      { d: 'M54 24H66C68 38 66 46 72 56C82 68 82 88 68 96C58 100 46 96 42 84C38 72 46 58 52 48C54 40 52 32 54 24Z' },
      { d: 'M60 24V15' },
      { d: 'M52 78C50 68 54 60 58 54', opacity: 0.65, strokeWidth: 2.5 },
    ],
  },
  'bitter-gourd': {
    slug: 'bitter-gourd',
    paths: [
      { d: 'M74 22C82 32 82 54 72 74C64 90 50 98 40 98C36 86 40 66 48 48C56 32 66 22 74 22Z' },
      { d: 'M74 22L78 15M40 98L36 104' },
      { d: 'M56 44C58 48 54 52 50 54M68 48C66 54 62 58 58 60M52 68C54 74 48 78 44 80M62 72C60 78 56 82 52 84', opacity: 0.75, strokeWidth: 2.6 },
    ],
  },
  'ridge-gourd': {
    slug: 'ridge-gourd',
    paths: [
      { d: 'M76 20C82 26 78 48 66 72C56 90 46 100 38 98C36 90 44 68 56 46C64 30 70 20 76 20Z' },
      { d: 'M70 28C62 46 52 68 43 92M74 34C66 52 56 74 47 94', opacity: 0.75, strokeWidth: 2.5 },
      { d: 'M76 20L82 14' },
    ],
  },
  capsicum: {
    slug: 'capsicum',
    paths: [
      { d: 'M36 42C36 32 50 30 60 36C70 30 84 32 84 42C90 54 88 78 78 88C72 94 64 92 60 88C56 92 48 94 42 88C32 78 30 54 36 42Z' },
      { d: 'M60 36C60 26 64 20 70 20' },
      { d: 'M48 44C46 58 46 74 50 86M72 44C74 58 74 74 70 86', opacity: 0.65, strokeWidth: 2.5 },
    ],
  },
  'green-chilli': {
    slug: 'green-chilli',
    paths: [
      { d: 'M70 26C82 32 84 52 72 72C62 88 42 98 28 96C36 86 48 76 56 60C62 46 60 32 70 26Z' },
      { d: 'M64 28L74 26M70 24C72 16 78 14 84 16' },
      { d: 'M68 42C66 56 58 70 46 82', opacity: 0.65, strokeWidth: 2.5 },
    ],
  },
  lemon: {
    slug: 'lemon',
    paths: [
      { d: 'M24 62C24 44 40 34 60 34C80 34 96 44 96 62C96 80 80 88 60 88C40 88 24 80 24 62Z' },
      { d: 'M24 62C20 62 18 60 20 56M96 62C100 62 102 60 100 56' },
      { d: 'M44 50C44 50 45 51 46 50M54 46C54 46 55 47 56 46M48 64C48 64 49 65 50 64M72 70C72 70 73 71 74 70', strokeWidth: 3 },
    ],
  },
  cucumber: {
    slug: 'cucumber',
    paths: [
      { d: 'M30 84C24 76 28 64 42 50L70 24C80 18 90 22 92 32C94 40 86 52 72 66L44 90C36 94 32 88 30 84Z' },
      { d: 'M88 24L96 18' },
      { d: 'M46 64H47M60 50H61M74 36H75M56 68H57M70 54H71', opacity: 0.75, strokeWidth: 3 },
    ],
  },
  pumpkin: {
    slug: 'pumpkin',
    paths: [
      { d: 'M60 38C82 38 98 48 98 66C98 84 82 94 60 94C38 94 22 84 22 66C22 48 38 38 60 38Z' },
      { d: 'M60 38V94M44 40C38 54 38 78 44 92M76 40C82 54 82 78 76 92', opacity: 0.75, strokeWidth: 2.6 },
      { d: 'M56 38C56 26 60 20 68 20L66 38' },
    ],
  },
  'french-beans': {
    slug: 'french-beans',
    paths: [
      { d: 'M42 22C34 42 38 72 56 96C62 94 58 76 50 56C46 42 46 30 42 22Z' },
      { d: 'M66 20C60 44 64 72 82 94C88 92 84 74 76 54C72 40 72 28 66 20Z' },
      { d: 'M42 22C42 16 48 14 54 16M66 20C66 14 72 12 78 14', opacity: 0.75, strokeWidth: 2.6 },
    ],
  },
  'cluster-beans': {
    slug: 'cluster-beans',
    needsLabelEmphasis: true,
    paths: [
      { d: 'M60 22V34M50 32H70' },
      { d: 'M54 32L36 86C40 90 46 84 56 34' },
      { d: 'M60 32V92C64 92 66 84 64 34' },
      { d: 'M66 32L84 84C80 88 74 82 66 34' },
    ],
  },
  'green-peas': {
    slug: 'green-peas',
    paths: [
      { d: 'M24 72C34 44 58 28 96 28C88 58 64 84 24 72Z' },
      { d: 'M44 64A6 6 0 1 0 44.1 64M59 56A6 6 0 1 0 59.1 56M74 47A6 6 0 1 0 74.1 47' },
      { d: 'M96 28C102 22 106 24 104 32', opacity: 0.75, strokeWidth: 2.6 },
    ],
  },
  drumstick: {
    slug: 'drumstick',
    paths: [
      { d: 'M34 22L48 98M42 20L56 96' },
      { d: 'M72 20L84 98M80 18L92 96' },
      { d: 'M37 42H45M40 64H48M43 82H51M75 40H83M78 62H86M81 80H89', opacity: 0.7, strokeWidth: 2.4 },
    ],
  },
  'raw-banana': {
    slug: 'raw-banana',
    paths: [
      { d: 'M40 34C28 54 34 80 58 94C64 88 54 70 48 48L46 34' },
      { d: 'M56 32C46 54 54 80 78 90C82 82 70 64 64 46L62 32' },
      { d: 'M72 30C66 52 74 74 94 82C96 74 84 58 78 42L76 28' },
      { d: 'M38 34C48 26 66 24 80 28' },
    ],
  },
  'sweet-corn': {
    slug: 'sweet-corn',
    paths: [
      { d: 'M46 68V38C46 26 52 20 60 20C68 20 74 26 74 38V68' },
      { d: 'M60 20V12M54 20L50 14M66 20L70 14', opacity: 0.7, strokeWidth: 2.4 },
      { d: 'M46 42H74M46 54H74M56 26V66M64 26V66', opacity: 0.6, strokeWidth: 2.2 },
      { d: 'M36 96C30 74 34 54 44 46L58 96M84 96C90 74 86 54 76 46L62 96M44 96H76' },
    ],
  },

  // --- Roots & Tubers ---
  potato: {
    slug: 'potato',
    paths: [
      { d: 'M24 62C24 44 40 34 62 36C84 38 96 50 96 66C96 82 80 90 58 88C36 86 24 78 24 62Z' },
      { d: 'M44 54H46M64 48H66M74 68H76M50 72H52', strokeWidth: 3.4 },
    ],
  },
  onion: {
    slug: 'onion',
    paths: [
      { d: 'M60 28C66 38 90 48 90 68C90 86 76 94 60 94C44 94 30 86 30 68C30 48 54 38 60 28Z' },
      { d: 'M60 28L56 18M60 28L64 18' },
      { d: 'M60 32V92M48 42C42 56 42 78 50 90M72 42C78 56 78 78 70 90', opacity: 0.65, strokeWidth: 2.5 },
      { d: 'M52 94L48 102M60 94V104M68 94L72 102', opacity: 0.75, strokeWidth: 2.4 },
    ],
  },
  garlic: {
    slug: 'garlic',
    paths: [
      { d: 'M60 24C64 40 90 50 90 72C90 86 76 92 60 92C44 92 30 86 30 72C30 50 56 40 60 24Z' },
      { d: 'M56 26C56 18 64 18 64 26' },
      { d: 'M60 38V90M46 50C40 64 40 80 48 90M74 50C80 64 80 80 72 90', opacity: 0.75, strokeWidth: 2.6 },
    ],
  },
  ginger: {
    slug: 'ginger',
    paths: [
      { d: 'M26 70C20 62 24 50 36 48C42 48 46 50 50 44C52 32 64 28 72 34C78 40 76 48 84 48C94 48 98 60 90 68C84 74 76 72 72 78C68 88 54 90 48 80C42 74 32 78 26 70Z' },
      { d: 'M42 62C46 58 50 58 54 62M64 44C66 48 64 52 60 54M76 58C74 62 76 66 80 68', opacity: 0.65, strokeWidth: 2.4 },
    ],
  },
  carrot: {
    slug: 'carrot',
    paths: [
      { d: 'M42 38C48 30 72 30 78 38C74 62 66 86 60 102C54 86 46 62 42 38Z' },
      { d: 'M60 32V16M60 32L46 18M60 32L74 18' },
      { d: 'M48 52H58M62 64H70M52 78H60', opacity: 0.7, strokeWidth: 2.6 },
    ],
  },
  beetroot: {
    slug: 'beetroot',
    paths: [
      { d: 'M60 38C80 38 92 48 90 66C88 80 68 88 60 100C52 88 32 80 30 66C28 48 40 38 60 38Z' },
      { d: 'M54 38L44 18M60 38V14M66 38L76 18' },
      { d: 'M42 58C44 50 50 46 56 46', opacity: 0.65, strokeWidth: 2.5 },
    ],
  },
  radish: {
    slug: 'radish',
    paths: [
      { d: 'M48 36H72C72 58 66 86 60 104C54 86 48 58 48 36Z' },
      { d: 'M52 36L42 18M60 36V14M68 36L78 18' },
      { d: 'M52 52H62M56 68H66M56 82H62', opacity: 0.7, strokeWidth: 2.5 },
    ],
  },
  'sweet-potato': {
    slug: 'sweet-potato',
    paths: [
      { d: 'M24 72C26 52 46 38 66 38C82 38 96 44 96 54C92 74 72 86 50 86C34 86 24 80 24 72Z' },
      { d: 'M24 72L16 78M96 54L104 48' },
      { d: 'M46 58L52 60M68 54L74 56M58 72L64 72', opacity: 0.65, strokeWidth: 2.5 },
    ],
  },
  yam: {
    slug: 'yam',
    needsLabelEmphasis: true,
    paths: [
      { d: 'M26 70C22 48 36 32 60 32C84 32 98 48 94 70C90 86 76 92 60 92C44 92 30 86 26 70Z' },
      { d: 'M38 56L52 50M64 46L80 54M44 74L64 78M70 70L82 68', opacity: 0.65, strokeWidth: 2.5 },
    ],
  },

  // --- More vegetables from the Pune market ---
  'colocasia-leaves': {
    slug: 'colocasia-leaves',
    paths: [
      { d: 'M60 104V60' },
      { d: 'M60 62C34 66 22 50 26 28C42 26 54 32 60 44C66 32 78 26 94 28C98 50 86 66 60 62Z' },
      { d: 'M60 60V44M60 56L38 36M60 56L82 36', opacity: 0.65, strokeWidth: 2.5 },
    ],
  },
  'sorrel-leaves': {
    slug: 'sorrel-leaves',
    paths: [
      { d: 'M44 104C46 84 48 74 48 62M76 104C74 84 72 74 72 62' },
      { d: 'M48 62C32 58 28 36 42 20C56 34 58 54 48 62Z' },
      { d: 'M72 62C62 54 64 34 78 20C92 36 88 58 72 62Z' },
      { d: 'M46 58L42 32M74 58L78 32', opacity: 0.65, strokeWidth: 2.5 },
    ],
  },
  gongura: {
    slug: 'gongura',
    paths: [
      { d: 'M60 106V70' },
      { d: 'M60 70C54 56 54 34 60 16C66 34 66 56 60 70Z' },
      { d: 'M58 72C42 66 30 52 22 34C40 40 54 54 58 72Z' },
      { d: 'M62 72C78 66 90 52 98 34C80 40 66 54 62 72Z' },
      { d: 'M60 64V30M50 60L34 44M70 60L86 44', opacity: 0.65, strokeWidth: 2.5 },
    ],
  },
  'mustard-leaves': {
    slug: 'mustard-leaves',
    paths: [
      { d: 'M60 108V40' },
      { d: 'M60 78C44 84 38 74 44 66C32 64 32 50 42 48C36 36 46 22 60 16C74 22 84 36 78 48C88 50 88 64 76 66C82 74 76 84 60 78Z' },
      { d: 'M60 66L48 56M60 66L72 56M60 48L52 38M60 48L68 38', opacity: 0.65, strokeWidth: 2.5 },
    ],
  },
  bathua: {
    slug: 'bathua',
    paths: [
      { d: 'M60 108V24' },
      { d: 'M60 30C50 26 48 16 60 8C72 16 70 26 60 30Z' },
      { d: 'M60 56C46 58 34 50 32 38C46 36 56 42 60 56Z' },
      { d: 'M60 56C74 58 86 50 88 38C74 36 64 42 60 56Z' },
      { d: 'M60 82C44 86 30 78 26 64C42 60 56 68 60 82Z' },
      { d: 'M60 82C76 86 90 78 94 64C78 60 64 68 60 82Z' },
    ],
  },
  purslane: {
    slug: 'purslane',
    paths: [
      { d: 'M60 106C58 84 62 62 60 40' },
      { d: 'M60 40C50 40 46 28 54 20C62 20 68 30 60 40ZM60 40C70 42 80 34 78 24C68 20 60 28 60 40Z' },
      { d: 'M60 66C48 70 36 62 36 52C46 48 58 54 60 66ZM60 66C72 70 84 62 84 52C74 48 62 54 60 66Z' },
      { d: 'M59 90C48 94 34 88 32 78C42 72 56 78 59 90ZM59 90C70 94 86 88 88 78C78 72 64 78 59 90Z' },
    ],
  },
  'green-garlic': {
    slug: 'green-garlic',
    paths: [
      { d: 'M48 106C36 106 32 92 42 86C48 82 48 76 48 70M48 106C60 106 62 92 54 86C50 82 50 76 50 70' },
      { d: 'M76 106C64 106 62 92 70 86C74 82 74 76 74 70M76 106C88 106 90 92 80 86C76 82 76 76 76 70' },
      { d: 'M48 70L34 14M50 70L56 12M74 70L66 12M76 70L92 16' },
    ],
  },
  lettuce: {
    slug: 'lettuce',
    paths: [
      { d: 'M60 100C36 104 18 86 24 64C14 52 26 36 38 38C42 22 62 18 70 30C84 22 98 36 92 50C106 62 96 82 84 84C80 98 70 102 60 100Z' },
      { d: 'M60 98C56 76 58 60 64 44M58 78C48 74 42 66 40 56M60 70C70 68 78 60 80 52', opacity: 0.65, strokeWidth: 2.5 },
    ],
  },
  'ivy-gourd': {
    slug: 'ivy-gourd',
    paths: [
      { d: 'M28 74C20 60 34 36 50 30C62 26 66 36 60 50C52 70 38 84 28 74Z' },
      { d: 'M60 94C52 84 66 58 82 48C94 42 100 52 94 66C86 86 70 104 60 94Z' },
      { d: 'M52 30L58 18M88 47L98 36' },
      { d: 'M36 68C40 56 46 46 54 40M68 88C72 76 80 66 88 58', opacity: 0.65, strokeWidth: 2.5 },
    ],
  },
  'pointed-gourd': {
    slug: 'pointed-gourd',
    paths: [
      { d: 'M22 66C34 40 62 32 98 38C90 70 62 88 32 82C26 78 22 72 22 66Z' },
      { d: 'M98 38L108 28' },
      { d: 'M30 70C48 52 68 44 92 42M34 78C54 72 76 62 90 48', opacity: 0.65, strokeWidth: 2.5 },
    ],
  },
  'snake-gourd': {
    slug: 'snake-gourd',
    paths: [
      { d: 'M42 14C36 34 54 44 48 64C42 82 54 92 50 108' },
      { d: 'M54 14C50 32 68 44 62 64C56 82 68 92 58 108M50 108C52 112 56 112 58 108M42 14C46 10 50 10 54 14' },
      { d: 'M84 12C80 34 92 50 86 72C82 88 90 98 86 106M94 12C92 34 102 50 98 72C94 88 100 98 92 106M84 12H94M86 106H92' },
      { d: 'M49 28L56 34M54 60L58 66', opacity: 0.65, strokeWidth: 2.5 },
    ],
  },
  'sponge-gourd': {
    slug: 'sponge-gourd',
    paths: [
      { d: 'M24 92C12 80 22 60 40 46L70 24C84 14 100 26 94 42L72 72C58 92 38 106 24 92Z' },
      { d: 'M88 22L98 12' },
      { d: 'M30 84C44 66 62 50 84 34M42 90C54 76 68 62 82 48', opacity: 0.65, strokeWidth: 2.5 },
    ],
  },
  'round-gourd': {
    slug: 'round-gourd',
    paths: [
      { d: 'M46 40C66 38 78 54 76 72C74 92 58 100 42 98C24 96 16 82 18 66C20 50 32 40 46 40Z' },
      { d: 'M80 56C92 54 104 64 102 80C100 94 88 100 74 96' },
      { d: 'M46 40C46 34 50 28 56 26M46 40L36 34' },
      { d: 'M30 62C32 56 36 52 42 50', opacity: 0.65, strokeWidth: 2.5 },
    ],
  },
  'ash-gourd': {
    slug: 'ash-gourd',
    paths: [
      { d: 'M22 70C20 44 44 30 68 32C92 34 104 50 102 68C100 90 78 100 56 98C36 96 24 88 22 70Z' },
      { d: 'M102 60L112 54' },
      { d: 'M34 70C36 56 48 46 62 44M40 84L46 82M58 88L64 87M78 82L84 79', opacity: 0.65, strokeWidth: 2.5 },
    ],
  },
  'spiny-gourd': {
    slug: 'spiny-gourd',
    paths: [
      { d: 'M26 66C28 44 44 32 62 34C82 36 96 50 94 66C92 86 76 96 58 94C40 92 26 84 26 66Z' },
      { d: 'M62 34L66 20' },
      { d: 'M40 42L36 34M80 42L86 34M96 62L104 60M88 84L94 90M60 95V104M34 84L28 90M26 62L18 60' },
      { d: 'M44 56L48 60M62 52V58M78 58L74 62M50 76L54 72M70 78L66 74', opacity: 0.65, strokeWidth: 2.5 },
    ],
  },
  'long-beans': {
    slug: 'long-beans',
    paths: [
      { d: 'M20 24C44 40 40 84 74 104M26 18C54 36 50 78 80 98M74 104C78 106 82 102 80 98M20 24C18 20 22 16 26 18' },
      { d: 'M100 16C84 38 88 74 56 100M106 20C92 42 96 78 62 106M56 100C54 104 58 108 62 106M100 16C104 14 108 16 106 20' },
    ],
  },
  'flat-beans': {
    slug: 'flat-beans',
    paths: [
      { d: 'M18 52C40 30 80 26 104 40C98 62 70 78 40 72C28 70 20 62 18 52Z' },
      { d: 'M104 40L112 32' },
      { d: 'M34 92C52 82 78 82 96 92C80 106 52 108 34 92Z' },
      { d: 'M40 54C42 50 48 50 50 54C48 60 42 60 40 54ZM62 50C64 46 70 46 72 50C70 56 64 56 62 50ZM82 48C84 44 90 44 92 48', opacity: 0.65, strokeWidth: 2.5 },
    ],
  },
  'double-beans': {
    slug: 'double-beans',
    paths: [
      { d: 'M20 60C28 36 66 24 100 34C104 58 78 82 44 82C28 82 18 72 20 60Z' },
      { d: 'M36 60C38 50 52 50 54 60C52 70 38 70 36 60ZM64 54C66 44 82 44 84 54C82 64 66 64 64 54Z' },
      { d: 'M100 34L108 24' },
      { d: 'M44 102C48 94 62 94 66 102C62 110 48 110 44 102Z' },
    ],
  },
  kohlrabi: {
    slug: 'kohlrabi',
    paths: [
      { d: 'M60 104C36 104 24 88 28 70C32 54 46 48 60 48C74 48 88 54 92 70C96 88 84 104 60 104Z' },
      { d: 'M48 50C44 36 36 26 26 20M60 48C60 34 60 22 62 12M72 50C78 38 86 28 98 24' },
      { d: 'M62 12C54 16 52 26 60 32M26 20C22 28 26 36 38 36M98 24C100 34 94 40 82 40' },
      { d: 'M42 62H50M70 62H78', opacity: 0.65, strokeWidth: 2.5 },
    ],
  },
  broccoli: {
    slug: 'broccoli',
    paths: [
      { d: 'M46 70L52 104H68L74 70' },
      { d: 'M30 68C16 66 16 48 28 44C26 28 44 20 54 28C62 16 82 20 84 34C98 34 104 52 92 60C92 70 80 74 74 70C66 76 54 76 46 70C40 74 32 72 30 68Z' },
      { d: 'M42 46C44 42 50 42 52 46M66 42C68 38 74 38 76 42M54 60C56 56 62 56 64 60', opacity: 0.65, strokeWidth: 2.5 },
    ],
  },
  'red-cabbage': {
    slug: 'red-cabbage',
    paths: [
      { d: 'M60 102C34 102 18 84 20 60C22 36 40 20 62 20C86 20 102 38 100 62C98 86 82 102 60 102Z' },
      { d: 'M60 100C54 78 56 60 74 42M58 80C44 76 34 66 32 50' },
      { d: 'M57 70C68 72 80 68 88 58M62 58C58 48 50 40 42 36M44 88C40 84 36 78 34 72', opacity: 0.65, strokeWidth: 2.5 },
    ],
  },
  'button-mushroom': {
    slug: 'button-mushroom',
    paths: [
      { d: 'M20 62C20 38 40 22 62 24C84 26 98 42 98 60C98 68 88 68 78 66C62 62 46 62 34 68C26 70 20 68 20 62Z' },
      { d: 'M48 64C50 78 48 90 44 98C54 104 68 104 76 98C70 88 70 76 72 64' },
      { d: 'M36 46C40 38 48 34 56 34', opacity: 0.65, strokeWidth: 2.5 },
    ],
  },
  'baby-corn': {
    slug: 'baby-corn',
    paths: [
      { d: 'M34 100C26 78 30 44 44 18C56 44 58 78 50 100Z' },
      { d: 'M72 104C66 84 70 54 82 32C94 54 96 84 88 104Z' },
      { d: 'M34 74H53M34 60H54M37 46H52M40 34H49M34 88H52M72 84H91M72 70H92M75 56H90', opacity: 0.65, strokeWidth: 2.5 },
    ],
  },
  zucchini: {
    slug: 'zucchini',
    paths: [
      { d: 'M18 88C14 78 24 66 38 56L82 26C92 20 102 32 96 42L56 88C44 102 24 102 18 88Z' },
      { d: 'M90 24L98 12L108 20L98 30' },
      { d: 'M30 86C44 72 62 56 84 38M44 92L46 90', opacity: 0.65, strokeWidth: 2.5 },
    ],
  },
  'red-capsicum': {
    slug: 'red-capsicum',
    paths: [
      { d: 'M60 40C44 28 22 36 24 60C26 84 40 104 50 100C56 98 64 98 70 100C82 104 96 84 96 60C98 36 76 28 60 40Z' },
      { d: 'M60 40C58 30 62 20 72 16' },
      { d: 'M46 48C40 62 42 80 50 92M74 48C80 62 78 80 70 92M34 56C34 50 38 46 42 46', opacity: 0.65, strokeWidth: 2.5 },
    ],
  },
  'yellow-capsicum': {
    slug: 'yellow-capsicum',
    paths: [
      { d: 'M58 34C40 26 26 40 30 62C32 82 38 100 48 102C56 104 66 104 74 102C86 98 92 80 92 60C94 38 76 26 58 34Z' },
      { d: 'M58 34L54 18L64 16L66 32' },
      { d: 'M60 44V92M44 46C40 60 42 78 48 92M78 46C82 60 80 78 74 92', opacity: 0.65, strokeWidth: 2.5 },
    ],
  },
  'bajji-chilli': {
    slug: 'bajji-chilli',
    paths: [
      { d: 'M30 26C20 40 24 66 46 84C62 98 86 104 100 100C82 88 66 72 58 50C54 36 40 22 30 26Z' },
      { d: 'M32 26C30 18 24 14 16 14' },
      { d: 'M28 32L40 24' },
      { d: 'M36 44C44 64 58 80 78 92', opacity: 0.65, strokeWidth: 2.5 },
    ],
  },
  'cherry-tomato': {
    slug: 'cherry-tomato',
    paths: [
      { d: 'M38 58C54 58 60 70 58 82C56 96 44 100 34 98C22 96 16 86 18 76C20 64 28 58 38 58Z' },
      { d: 'M82 50C98 50 104 62 102 76C100 90 88 94 78 92C66 90 60 80 62 68C64 56 72 50 82 50Z' },
      { d: 'M38 58C40 40 52 26 62 16M82 50C78 36 70 24 62 16' },
      { d: 'M38 58L30 54M38 58L46 54M82 50L74 46M82 50L90 46', opacity: 0.65, strokeWidth: 2.5 },
    ],
  },
  'raw-mango': {
    slug: 'raw-mango',
    paths: [
      { d: 'M84 26C104 38 106 70 84 90C62 108 30 104 22 84C16 68 30 56 46 48C60 42 68 22 84 26Z' },
      { d: 'M84 26C84 18 88 12 94 10' },
      { d: 'M88 18C76 10 62 12 54 20C66 26 80 26 88 18Z' },
      { d: 'M34 84C46 92 66 90 78 78', opacity: 0.65, strokeWidth: 2.5 },
    ],
  },
  'raw-papaya': {
    slug: 'raw-papaya',
    paths: [
      { d: 'M60 18C74 18 78 36 86 56C94 78 86 106 60 106C34 106 26 78 34 56C42 36 46 18 60 18Z' },
      { d: 'M60 18V10' },
      { d: 'M60 48C68 48 72 62 72 74C72 86 68 92 60 92C52 92 48 86 48 74C48 62 52 48 60 48ZM60 60V64M56 72V76M64 72V76M60 82V84', opacity: 0.65, strokeWidth: 2.5 },
    ],
  },
  'raw-jackfruit': {
    slug: 'raw-jackfruit',
    paths: [
      { d: 'M60 24C86 24 100 44 98 68C96 92 80 108 58 106C36 104 22 88 22 64C22 42 38 24 60 24Z' },
      { d: 'M60 24V10M60 14C68 8 78 8 84 14C78 20 68 20 60 14Z' },
      { d: 'M42 44L46 40L50 44M62 42L66 38L70 42M34 62L38 58L42 62M54 62L58 58L62 62M76 60L80 56L84 60M42 80L46 76L50 80M64 80L68 76L72 80M54 96L58 92L62 96', opacity: 0.65, strokeWidth: 2.5 },
    ],
  },
  amla: {
    slug: 'amla',
    paths: [
      { d: 'M46 46C64 46 74 58 72 74C70 90 58 98 44 96C28 94 20 82 22 68C24 54 34 46 46 46Z' },
      { d: 'M84 28C98 28 107 39 104 53C102 65 91 70 81 67C77 66 74 63 72 60M66 46C68 35 75 28 84 28M46 46L52 30M80 26L84 14' },
      { d: 'M46 48C42 62 42 80 46 94M46 48C56 60 58 80 54 94M46 48C32 58 32 78 38 92', opacity: 0.65, strokeWidth: 2.5 },
    ],
  },
  'green-chickpeas': {
    slug: 'green-chickpeas',
    paths: [
      { d: 'M60 106C62 80 56 50 64 14' },
      { d: 'M62 40C74 28 92 32 96 44C90 58 72 58 62 40Z' },
      { d: 'M60 66C48 54 30 58 26 70C32 84 50 84 60 66Z' },
      { d: 'M61 84C72 72 90 76 94 88C88 100 70 100 61 84Z' },
      { d: 'M78 44C80 40 86 40 88 44M36 70C38 66 44 66 46 70M76 88C78 84 84 84 86 88', opacity: 0.65, strokeWidth: 2.5 },
      { d: 'M60 22L48 16M62 26L74 18' },
    ],
  },
  'pigeon-pea-pods': {
    slug: 'pigeon-pea-pods',
    paths: [
      { d: 'M20 42C36 28 72 26 100 40C86 56 44 60 20 42Z' },
      { d: 'M24 78C44 62 78 62 98 80C80 94 44 96 24 78Z' },
      { d: 'M100 40L110 36M98 80L108 82' },
      { d: 'M42 30L46 56M58 28L60 57M76 30L74 55M46 66L48 92M62 64V93M78 67L76 91', opacity: 0.65, strokeWidth: 2.5 },
    ],
  },
  'groundnut-pods': {
    slug: 'groundnut-pods',
    paths: [
      { d: 'M30 34C44 22 58 32 60 44C62 56 74 56 82 66C94 82 82 102 64 98C48 94 50 78 42 70C28 62 18 46 30 34Z' },
      { d: 'M88 20C98 18 106 28 102 38C98 46 102 52 96 58C86 64 76 54 80 42C82 32 80 22 88 20Z' },
      { d: 'M34 42L46 54M42 36L52 48M60 70L72 84M68 66L80 78M56 82L66 92', opacity: 0.65, strokeWidth: 2.5 },
    ],
  },
  coconut: {
    slug: 'coconut',
    paths: [
      { d: 'M60 22C88 22 104 42 102 66C100 90 82 104 58 102C34 100 18 84 20 60C22 38 38 22 60 22Z' },
      { d: 'M46 46C50 42 54 46 52 50C50 54 44 52 46 46ZM68 44C72 40 76 44 74 48C72 52 66 50 68 44ZM56 62C60 58 64 62 62 66C60 70 54 68 56 62Z' },
      { d: 'M30 74C36 86 46 92 58 92M88 74C84 84 76 90 68 92M34 40C38 34 44 30 50 30', opacity: 0.65, strokeWidth: 2.5 },
    ],
  },
  'banana-flower': {
    slug: 'banana-flower',
    paths: [
      { d: 'M60 12C62 26 86 44 86 72C86 94 74 108 60 108C46 108 34 94 34 72C34 44 58 26 60 12Z' },
      { d: 'M60 34C50 54 48 84 60 108M60 34C74 50 78 78 70 104' },
      { d: 'M34 70C24 66 18 72 14 82C24 86 32 84 38 80' },
      { d: 'M42 62C44 54 48 48 52 42', opacity: 0.65, strokeWidth: 2.5 },
    ],
  },
  'colocasia-root': {
    slug: 'colocasia-root',
    paths: [
      { d: 'M52 28C74 26 88 48 86 72C84 94 70 106 52 104C34 102 24 86 26 66C28 46 36 30 52 28Z' },
      { d: 'M52 28C50 20 54 12 60 10M56 28C62 22 70 20 76 22' },
      { d: 'M32 52C46 58 66 58 82 52M28 70C44 78 68 78 86 70M32 88C46 94 66 94 80 88', opacity: 0.65, strokeWidth: 2.5 },
      { d: 'M88 84C98 82 106 90 102 100C94 106 82 102 78 96' },
    ],
  },
  turnip: {
    slug: 'turnip',
    paths: [
      { d: 'M60 42C86 40 102 54 98 70C94 86 74 90 66 100L60 114L54 100C46 90 26 86 22 70C18 54 34 40 60 42Z' },
      { d: 'M54 42C50 28 42 18 30 14C30 28 38 38 54 42ZM64 42C64 28 70 16 84 10C88 24 80 36 64 42Z' },
      { d: 'M24 66C40 74 80 74 96 66', opacity: 0.65, strokeWidth: 2.5 },
    ],
  },
  'fresh-turmeric': {
    slug: 'fresh-turmeric',
    paths: [
      { d: 'M22 58C34 46 50 50 60 44C70 38 84 30 96 38C104 46 96 58 84 60C76 62 74 68 78 80C82 92 72 100 64 92C58 84 58 72 50 70C40 70 28 76 20 70C16 66 18 62 22 58Z' },
      { d: 'M66 42C62 32 66 20 74 18C82 20 82 30 78 36' },
      { d: 'M36 52L38 68M48 49L52 68M74 38L80 56M64 76L74 72M66 86L78 84', opacity: 0.65, strokeWidth: 2.5 },
    ],
  },
  'sprouted-moong': {
    slug: 'sprouted-moong',
    paths: [
      { d: 'M28 56C18 46 24 28 40 28C54 28 60 44 52 54C44 64 36 64 28 56Z' },
      { d: 'M70 82C60 72 66 54 82 54C96 54 102 70 94 80C86 90 78 90 70 82Z' },
      { d: 'M53 50C66 48 72 36 68 24C66 16 56 16 54 24M69 80C56 82 46 92 52 104C56 110 66 108 66 100' },
      { d: 'M34 40C38 35 44 35 48 40M76 66C80 61 86 61 90 66', opacity: 0.65, strokeWidth: 2.5 },
    ],
  },
  'sprouted-matki': {
    slug: 'sprouted-matki',
    paths: [
      { d: 'M20 40C20 30 44 26 52 34C58 42 50 52 38 52C28 52 20 48 20 40Z' },
      { d: 'M64 62C64 52 88 48 96 56C102 64 94 74 82 74C72 74 64 70 64 62Z' },
      { d: 'M26 88C26 78 50 74 58 82C64 90 56 100 44 100C34 100 26 96 26 88Z' },
      { d: 'M54 38C68 40 76 30 72 20M98 60C108 66 108 78 100 84M60 88C74 92 82 104 76 110' },
      { d: 'M30 40H42M74 62H86M36 88H48', opacity: 0.65, strokeWidth: 2.5 },
    ],
  },
  'sprouted-chana': {
    slug: 'sprouted-chana',
    paths: [
      { d: 'M46 30C54 22 62 26 62 34C76 40 78 62 64 70C48 78 28 68 28 52C28 40 36 32 46 30Z' },
      { d: 'M84 70C90 64 98 68 98 74C106 80 106 94 96 100C84 106 70 98 70 86C70 78 76 72 84 70Z' },
      { d: 'M62 32C74 30 84 20 80 12M72 94C58 92 44 98 46 108' },
      { d: 'M40 44C46 50 48 58 46 66M80 82C84 86 86 92 84 96', opacity: 0.65, strokeWidth: 2.5 },
    ],
  },
  'mixed-sprouts': {
    slug: 'mixed-sprouts',
    paths: [
      { d: 'M14 62H106C104 88 86 104 60 104C34 104 16 88 14 62Z' },
      { d: 'M26 62C24 50 36 44 44 50C50 54 50 60 48 62M50 62C48 46 64 40 72 48C78 54 76 60 74 62M76 62C78 52 90 50 94 62' },
      { d: 'M36 46C32 36 38 26 48 28M62 42C60 30 68 20 78 24M86 52C88 42 96 36 104 40' },
      { d: 'M30 76C44 82 76 82 90 76', opacity: 0.65, strokeWidth: 2.5 },
    ],
  },
}

export function getVegetableIllustration(slug?: string | null): VegetableIllustrationSpec {
  if (slug && slug in VEGETABLE_ILLUSTRATIONS) {
    return VEGETABLE_ILLUSTRATIONS[slug]!
  }
  return GENERIC_LEAF_ILLUSTRATION
}
