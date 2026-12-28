import { api } from '@/lib/api'
import type { BaseUnit, CreateVegetableUnitInput } from './types'

export interface SeedVegetableDefinition {
  nameEn: string
  nameMr: string
  nameHi: string
  categoryName: 'Leafy Greens' | 'Everyday Vegetables' | 'Roots & Tubers'
  baseUnit: BaseUnit
  units: CreateVegetableUnitInput[]
  imageUrl?: string
}

export interface SeedCatalogSummary {
  categoriesCreated: number
  categoriesReused: number
  vegetablesAdded: number
  vegetablesReused: number
  vegetablesUpdated: number
  pricesCreated: number
  totalVegetables: number
  addedVegetables?: string[]
  reusedVegetables?: string[]
  updatedVegetables?: string[]
  pricedVegetables?: string[]
}

const UNITS_BUNCH_1: CreateVegetableUnitInput[] = [
  { label: '1 bunch', quantityInBaseUnit: '1.000', defaultOption: true },
]

const UNITS_PIECE_1: CreateVegetableUnitInput[] = [
  { label: '1 piece', quantityInBaseUnit: '1.000', defaultOption: true },
]

const UNITS_KG_250_500_1KG: CreateVegetableUnitInput[] = [
  { label: '250g', quantityInBaseUnit: '0.250', defaultOption: false },
  { label: '500g', quantityInBaseUnit: '0.500', defaultOption: true },
  { label: '1kg', quantityInBaseUnit: '1.000', defaultOption: false },
]

const UNITS_KG_500_1KG: CreateVegetableUnitInput[] = [
  { label: '500g', quantityInBaseUnit: '0.500', defaultOption: true },
  { label: '1kg', quantityInBaseUnit: '1.000', defaultOption: false },
]

const UNITS_KG_100_250_500: CreateVegetableUnitInput[] = [
  { label: '100g', quantityInBaseUnit: '0.100', defaultOption: false },
  { label: '250g', quantityInBaseUnit: '0.250', defaultOption: false },
  { label: '500g', quantityInBaseUnit: '0.500', defaultOption: true },
]

export const DEFAULT_CATALOG_CATEGORIES = [
  'Leafy Greens',
  'Everyday Vegetables',
  'Roots & Tubers',
] as const

const market = (
  nameEn: string,
  nameMr: string,
  nameHi: string,
  categoryName: SeedVegetableDefinition['categoryName'],
  baseUnit: BaseUnit,
  units: CreateVegetableUnitInput[],
): SeedVegetableDefinition => ({ nameEn, nameMr, nameHi, categoryName, baseUnit, units })

export const DEFAULT_CATALOG_VEGETABLES: SeedVegetableDefinition[] = [
  // A. Leafy Greens (8)
  {
    nameEn: 'Fresh Coriander',
    nameMr: 'कोथिंबीर',
    nameHi: 'धनिया',
    categoryName: 'Leafy Greens',
    baseUnit: 'BUNCH',
    units: UNITS_BUNCH_1,
  },
  {
    nameEn: 'Spinach (Palak)',
    nameMr: 'पालक',
    nameHi: 'पालक',
    categoryName: 'Leafy Greens',
    baseUnit: 'BUNCH',
    units: UNITS_BUNCH_1,
  },
  {
    nameEn: 'Fenugreek (Methi)',
    nameMr: 'मेथी',
    nameHi: 'मेथी',
    categoryName: 'Leafy Greens',
    baseUnit: 'BUNCH',
    units: UNITS_BUNCH_1,
  },
  {
    nameEn: 'Mint (Pudina)',
    nameMr: 'पुदिना',
    nameHi: 'पुदीना',
    categoryName: 'Leafy Greens',
    baseUnit: 'BUNCH',
    units: UNITS_BUNCH_1,
  },
  {
    nameEn: 'Amaranth (Math)',
    nameMr: 'माठ',
    nameHi: 'चौलाई',
    categoryName: 'Leafy Greens',
    baseUnit: 'BUNCH',
    units: UNITS_BUNCH_1,
  },
  {
    nameEn: 'Dill Leaves (Shepu)',
    nameMr: 'शेपू',
    nameHi: 'सोया साग',
    categoryName: 'Leafy Greens',
    baseUnit: 'BUNCH',
    units: UNITS_BUNCH_1,
  },
  {
    nameEn: 'Spring Onion',
    nameMr: 'पातीचा कांदा',
    nameHi: 'हरा प्याज',
    categoryName: 'Leafy Greens',
    baseUnit: 'BUNCH',
    units: UNITS_BUNCH_1,
  },
  {
    nameEn: 'Curry Leaves',
    nameMr: 'कढीपत्ता',
    nameHi: 'करी पत्ता',
    categoryName: 'Leafy Greens',
    baseUnit: 'BUNCH',
    units: UNITS_BUNCH_1,
  },

  // B. Everyday Vegetables (17)
  {
    nameEn: 'Tomato',
    nameMr: 'टोमॅटो',
    nameHi: 'टमाटर',
    categoryName: 'Everyday Vegetables',
    baseUnit: 'KG',
    units: UNITS_KG_250_500_1KG,
  },
  {
    nameEn: 'Okra (Bhendi)',
    nameMr: 'भेंडी',
    nameHi: 'भिंडी',
    categoryName: 'Everyday Vegetables',
    baseUnit: 'KG',
    units: UNITS_KG_250_500_1KG,
  },
  {
    nameEn: 'Brinjal (Vangi)',
    nameMr: 'वांगी',
    nameHi: 'बैंगन',
    categoryName: 'Everyday Vegetables',
    baseUnit: 'KG',
    units: UNITS_KG_250_500_1KG,
  },
  {
    nameEn: 'Cabbage',
    nameMr: 'कोबी',
    nameHi: 'पत्ता गोभी',
    categoryName: 'Everyday Vegetables',
    baseUnit: 'KG',
    units: UNITS_KG_500_1KG,
  },
  {
    nameEn: 'Cauliflower',
    nameMr: 'फुलकोबी',
    nameHi: 'फूलगोभी',
    categoryName: 'Everyday Vegetables',
    baseUnit: 'KG',
    units: UNITS_KG_500_1KG,
  },
  {
    nameEn: 'Capsicum',
    nameMr: 'ढोबळी मिरची',
    nameHi: 'शिमला मिर्च',
    categoryName: 'Everyday Vegetables',
    baseUnit: 'KG',
    units: UNITS_KG_250_500_1KG,
  },
  {
    nameEn: 'Cucumber',
    nameMr: 'काकडी',
    nameHi: 'खीरा',
    categoryName: 'Everyday Vegetables',
    baseUnit: 'KG',
    units: UNITS_KG_250_500_1KG,
  },
  {
    nameEn: 'Bottle Gourd (Dudhi)',
    nameMr: 'दुधी भोपळा',
    nameHi: 'लौकी',
    categoryName: 'Everyday Vegetables',
    baseUnit: 'KG',
    units: UNITS_KG_500_1KG,
  },
  {
    nameEn: 'Bitter Gourd (Karela)',
    nameMr: 'कारले',
    nameHi: 'करेला',
    categoryName: 'Everyday Vegetables',
    baseUnit: 'KG',
    units: UNITS_KG_250_500_1KG,
  },
  {
    nameEn: 'Ridge Gourd (Dodka)',
    nameMr: 'दोडका',
    nameHi: 'तुरई',
    categoryName: 'Everyday Vegetables',
    baseUnit: 'KG',
    units: UNITS_KG_250_500_1KG,
  },
  {
    nameEn: 'Cluster Beans (Gawar)',
    nameMr: 'गवार',
    nameHi: 'ग्वार फली',
    categoryName: 'Everyday Vegetables',
    baseUnit: 'KG',
    units: UNITS_KG_250_500_1KG,
  },
  {
    nameEn: 'French Beans',
    nameMr: 'फरसबी',
    nameHi: 'फ्रेंच बीन्स',
    categoryName: 'Everyday Vegetables',
    baseUnit: 'KG',
    units: UNITS_KG_250_500_1KG,
  },
  {
    nameEn: 'Green Peas (Matar)',
    nameMr: 'हिरवे मटार',
    nameHi: 'हरी मटर',
    categoryName: 'Everyday Vegetables',
    baseUnit: 'KG',
    units: UNITS_KG_250_500_1KG,
  },
  {
    nameEn: 'Drumstick (Shevga)',
    nameMr: 'शेवगा',
    nameHi: 'सहजन',
    categoryName: 'Everyday Vegetables',
    baseUnit: 'PIECE',
    units: UNITS_PIECE_1,
  },
  {
    nameEn: 'Raw Banana (Kaccha Kela)',
    nameMr: 'कच्ची केळी',
    nameHi: 'कच्चा केला',
    categoryName: 'Everyday Vegetables',
    baseUnit: 'PIECE',
    units: UNITS_PIECE_1,
  },
  {
    nameEn: 'Lemon (Limbu)',
    nameMr: 'लिंबू',
    nameHi: 'नींबू',
    categoryName: 'Everyday Vegetables',
    baseUnit: 'PIECE',
    units: UNITS_PIECE_1,
  },
  {
    nameEn: 'Green Chilli (Mirchi)',
    nameMr: 'हिरवी मिरची',
    nameHi: 'हरी मिर्च',
    categoryName: 'Everyday Vegetables',
    baseUnit: 'KG',
    units: UNITS_KG_100_250_500,
  },

  // C. Roots & Tubers (11)
  {
    nameEn: 'Onion (Kanda)',
    nameMr: 'कांदा',
    nameHi: 'प्याज',
    categoryName: 'Roots & Tubers',
    baseUnit: 'KG',
    units: UNITS_KG_500_1KG,
  },
  {
    nameEn: 'Potato (Batata)',
    nameMr: 'बटाटा',
    nameHi: 'आलू',
    categoryName: 'Roots & Tubers',
    baseUnit: 'KG',
    units: UNITS_KG_500_1KG,
  },
  {
    nameEn: 'Sweet Potato (Ratale)',
    nameMr: 'रताळे',
    nameHi: 'शकरकंद',
    categoryName: 'Roots & Tubers',
    baseUnit: 'KG',
    units: UNITS_KG_500_1KG,
  },
  {
    nameEn: 'Carrot (Gajar)',
    nameMr: 'गाजर',
    nameHi: 'गाजर',
    categoryName: 'Roots & Tubers',
    baseUnit: 'KG',
    units: UNITS_KG_250_500_1KG,
  },
  {
    nameEn: 'Beetroot',
    nameMr: 'बीट',
    nameHi: 'चुकंदर',
    categoryName: 'Roots & Tubers',
    baseUnit: 'KG',
    units: UNITS_KG_250_500_1KG,
  },
  {
    nameEn: 'Radish (Mula)',
    nameMr: 'मुळा',
    nameHi: 'मूली',
    categoryName: 'Roots & Tubers',
    baseUnit: 'KG',
    units: UNITS_KG_250_500_1KG,
  },
  {
    nameEn: 'Ginger (Ale)',
    nameMr: 'आले',
    nameHi: 'अदरक',
    categoryName: 'Roots & Tubers',
    baseUnit: 'KG',
    units: UNITS_KG_100_250_500,
  },
  {
    nameEn: 'Garlic (Lasun)',
    nameMr: 'लसूण',
    nameHi: 'लहसुन',
    categoryName: 'Roots & Tubers',
    baseUnit: 'KG',
    units: UNITS_KG_100_250_500,
  },
  {
    nameEn: 'Sweet Corn',
    nameMr: 'स्वीट कॉर्न',
    nameHi: 'स्वीट कॉर्न',
    categoryName: 'Roots & Tubers',
    baseUnit: 'PIECE',
    units: UNITS_PIECE_1,
  },
  {
    nameEn: 'Yam (Suran)',
    nameMr: 'सुरण',
    nameHi: 'जिमीकंद',
    categoryName: 'Roots & Tubers',
    baseUnit: 'KG',
    units: UNITS_KG_500_1KG,
  },
  {
    nameEn: 'Pumpkin (Bhopla)',
    nameMr: 'भोपळा',
    nameHi: 'कद्दू',
    categoryName: 'Roots & Tubers',
    baseUnit: 'KG',
    units: UNITS_KG_500_1KG,
  },
  // D. More vegetables from the Pune market (40): added without a price, so customers see them only after
  // the owner sets one
  market(
    'Colocasia Leaves (Aluchi Pane)',
    'अळूची पाने',
    'अरबी के पत्ते',
    'Leafy Greens',
    'BUNCH',
    UNITS_BUNCH_1,
  ),
  market('Sorrel Leaves (Chuka)', 'चुका', 'चूका साग', 'Leafy Greens', 'BUNCH', UNITS_BUNCH_1),
  market('Gongura (Ambadi)', 'अंबाडी', 'गोंगुरा', 'Leafy Greens', 'BUNCH', UNITS_BUNCH_1),
  market(
    'Mustard Leaves (Sarson)',
    'मोहरीची पाने',
    'सरसों का साग',
    'Leafy Greens',
    'BUNCH',
    UNITS_BUNCH_1,
  ),
  market('Bathua (Chakvat)', 'चाकवत', 'बथुआ', 'Leafy Greens', 'BUNCH', UNITS_BUNCH_1),
  market('Purslane (Ghol)', 'घोळ', 'कुलफा', 'Leafy Greens', 'BUNCH', UNITS_BUNCH_1),
  market('Green Garlic', 'लसणाची पात', 'हरा लहसुन', 'Leafy Greens', 'BUNCH', UNITS_BUNCH_1),
  market('Lettuce', 'लेट्यूस', 'सलाद पत्ता', 'Leafy Greens', 'PIECE', UNITS_PIECE_1),
  market('Ivy Gourd (Tondli)', 'तोंडली', 'कुंदरू', 'Everyday Vegetables', 'KG', UNITS_KG_250_500_1KG),
  market(
    'Pointed Gourd (Parval)',
    'परवल',
    'परवल',
    'Everyday Vegetables',
    'KG',
    UNITS_KG_250_500_1KG,
  ),
  market(
    'Snake Gourd (Padwal)',
    'पडवळ',
    'चिचिंडा',
    'Everyday Vegetables',
    'KG',
    UNITS_KG_250_500_1KG,
  ),
  market(
    'Sponge Gourd (Ghosale)',
    'घोसाळे',
    'गिलकी',
    'Everyday Vegetables',
    'KG',
    UNITS_KG_250_500_1KG,
  ),
  market('Round Gourd (Dhemse)', 'ढेमसे', 'टिंडा', 'Everyday Vegetables', 'KG', UNITS_KG_250_500_1KG),
  market('Ash Gourd (Kohala)', 'कोहळा', 'पेठा', 'Everyday Vegetables', 'KG', UNITS_KG_500_1KG),
  market(
    'Spiny Gourd (Kartoli)',
    'करटोली',
    'ककोड़ा',
    'Everyday Vegetables',
    'KG',
    UNITS_KG_250_500_1KG,
  ),
  market(
    'Long Beans (Chavli)',
    'चवळीच्या शेंगा',
    'लोबिया फली',
    'Everyday Vegetables',
    'KG',
    UNITS_KG_250_500_1KG,
  ),
  market(
    'Flat Beans (Ghevda)',
    'घेवडा',
    'सेम फली',
    'Everyday Vegetables',
    'KG',
    UNITS_KG_250_500_1KG,
  ),
  market('Double Beans', 'डबल बी', 'डबल बीन्स', 'Everyday Vegetables', 'KG', UNITS_KG_250_500_1KG),
  market(
    'Kohlrabi (Navalkol)',
    'नवलकोल',
    'गांठ गोभी',
    'Everyday Vegetables',
    'KG',
    UNITS_KG_250_500_1KG,
  ),
  market('Broccoli', 'ब्रोकोली', 'ब्रोकली', 'Everyday Vegetables', 'KG', UNITS_KG_250_500_1KG),
  market('Red Cabbage', 'लाल कोबी', 'लाल पत्ता गोभी', 'Everyday Vegetables', 'KG', UNITS_KG_500_1KG),
  market(
    'Button Mushroom',
    'बटण मशरूम',
    'बटन मशरूम',
    'Everyday Vegetables',
    'KG',
    UNITS_KG_100_250_500,
  ),
  market('Baby Corn', 'बेबी कॉर्न', 'बेबी कॉर्न', 'Everyday Vegetables', 'KG', UNITS_KG_100_250_500),
  market('Zucchini', 'झुकिनी', 'ज़ुकिनी', 'Everyday Vegetables', 'KG', UNITS_KG_250_500_1KG),
  market(
    'Red Capsicum',
    'लाल ढोबळी मिरची',
    'लाल शिमला मिर्च',
    'Everyday Vegetables',
    'KG',
    UNITS_KG_250_500_1KG,
  ),
  market(
    'Yellow Capsicum',
    'पिवळी ढोबळी मिरची',
    'पीली शिमला मिर्च',
    'Everyday Vegetables',
    'KG',
    UNITS_KG_250_500_1KG,
  ),
  market(
    'Bajji Chilli (Bhavnagri)',
    'भजीची मिरची',
    'भावनगरी मिर्च',
    'Everyday Vegetables',
    'KG',
    UNITS_KG_250_500_1KG,
  ),
  market(
    'Cherry Tomato',
    'चेरी टोमॅटो',
    'चेरी टमाटर',
    'Everyday Vegetables',
    'KG',
    UNITS_KG_100_250_500,
  ),
  market('Raw Mango (Kairi)', 'कैरी', 'कच्चा आम', 'Everyday Vegetables', 'KG', UNITS_KG_250_500_1KG),
  market('Raw Papaya', 'कच्ची पपई', 'कच्चा पपीता', 'Everyday Vegetables', 'KG', UNITS_KG_500_1KG),
  market(
    'Raw Jackfruit (Phanas)',
    'कच्चा फणस',
    'कच्चा कटहल',
    'Everyday Vegetables',
    'KG',
    UNITS_KG_500_1KG,
  ),
  market('Amla (Avla)', 'आवळा', 'आंवला', 'Everyday Vegetables', 'KG', UNITS_KG_250_500_1KG),
  market(
    'Green Chickpeas (Harbhara)',
    'ओला हरभरा',
    'हरा चना',
    'Everyday Vegetables',
    'KG',
    UNITS_KG_250_500_1KG,
  ),
  market(
    'Pigeon Pea Pods (Tur)',
    'तुरीच्या शेंगा',
    'अरहर फली',
    'Everyday Vegetables',
    'KG',
    UNITS_KG_250_500_1KG,
  ),
  market(
    'Groundnut Pods',
    'भुईमुगाच्या शेंगा',
    'कच्ची मूंगफली',
    'Everyday Vegetables',
    'KG',
    UNITS_KG_250_500_1KG,
  ),
  market('Coconut (Naral)', 'नारळ', 'नारियल', 'Everyday Vegetables', 'PIECE', UNITS_PIECE_1),
  market(
    'Banana Flower (Kelphul)',
    'केळफूल',
    'केले का फूल',
    'Everyday Vegetables',
    'PIECE',
    UNITS_PIECE_1,
  ),
  market(
    'Sprouted Moong',
    'मोड आलेले मूग',
    'अंकुरित मूंग',
    'Everyday Vegetables',
    'KG',
    UNITS_KG_100_250_500,
  ),
  market(
    'Sprouted Matki',
    'मोड आलेली मटकी',
    'अंकुरित मोठ',
    'Everyday Vegetables',
    'KG',
    UNITS_KG_100_250_500,
  ),
  market(
    'Sprouted Chana',
    'मोड आलेले हरभरे',
    'अंकुरित चना',
    'Everyday Vegetables',
    'KG',
    UNITS_KG_100_250_500,
  ),
  market(
    'Mixed Sprouts',
    'मिक्स कडधान्ये',
    'मिक्स स्प्राउट्स',
    'Everyday Vegetables',
    'KG',
    UNITS_KG_100_250_500,
  ),
  market('Colocasia Root (Arvi)', 'अळकुडी', 'अरबी', 'Roots & Tubers', 'KG', UNITS_KG_250_500_1KG),
  market('Turnip (Shalgam)', 'सलगम', 'शलजम', 'Roots & Tubers', 'KG', UNITS_KG_250_500_1KG),
  market('Fresh Turmeric', 'ओली हळद', 'कच्ची हल्दी', 'Roots & Tubers', 'KG', UNITS_KG_100_250_500),
]

/**
 * Adds the vegetables that are missing and 3 categories idempotently via the backend endpoint.
 * Never creates stock movements or client-side prices; prices come only from the server.
 */
export async function seedDefaultCatalog(): Promise<SeedCatalogSummary> {
  return api.post<SeedCatalogSummary>('/api/vegetables/seed-catalog')
}
