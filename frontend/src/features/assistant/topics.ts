import type { StaffCatalogItem } from '@/features/catalog/types'
import { EXPECTED_VEGETABLE_IMAGES, vegetableSlug } from '@/features/catalog/vegetableImages'
import { isNotSoldYet } from '@/features/catalog/visibility'
import type { DailyPriceLine, PriceReason } from '@/features/pricing/dailyPrices'
import { isLowStock } from '@/lib/businessRules'
import { dec } from '@/lib/money'

/** What a vegetable has to say about itself. `HELLO` is the friendly one when there is nothing to report. */
export type TopicKind =
  | 'BELOW_COST'
  | 'NO_PRICE'
  | 'BELOW_CITY'
  | 'MARKET_UP'
  | 'MARKET_DOWN'
  | 'SELLING_FAST'
  | 'SLOW'
  | 'SOLD_OUT'
  | 'LOW_STOCK'
  | 'HELLO'

export interface Topic {
  kind: TopicKind
  /** The picture that speaks. */
  friend: string
  vegetable?: {
    id: number
    nameEn: string
    nameMr?: string | null
    nameHi?: string | null
    baseUnit: string
  }
  price?: string | number | null
  cost?: string | number | null
  suggested?: string | number
  stock?: string | number | null
}

const MOST = 3
/** What costs money first; everything else can wait. */
const OWNER_ORDER = [
  'BELOW_COST',
  'NO_PRICE',
  'BELOW_CITY',
  'MARKET_UP',
  'SELLING_FAST',
  'MARKET_DOWN',
  'SLOW',
] as const satisfies PriceReason[]
/** Who says hello, a different one each day. */
const HOSTS = ['tomato', 'carrot', 'brinjal', 'capsicum', 'onion', 'pumpkin', 'potato']

const PICTURES = new Set(EXPECTED_VEGETABLE_IMAGES.map(({ slug }) => slug))
/** Without a picture nobody can stand there and speak. */
const canSpeak = ({ nameEn }: { nameEn: string }) => PICTURES.has(vegetableSlug(nameEn))

export const hello = (day: number): Topic => ({ kind: 'HELLO', friend: HOSTS[day % HOSTS.length] })

/** The owner's prices that need a look today: for each reason one of the three that sell most, another one each day. */
export function ownerTopics(lines: DailyPriceLine[], day: number): Topic[] {
  const topics: Topic[] = []
  const used = new Set<number>()
  for (const kind of OWNER_ORDER) {
    const best = lines
      .filter((one) => canSpeak(one) && !used.has(one.vegetableId))
      .filter((one) => (one.facts ?? [one.reason]).includes(kind) && says(kind, one))
      .sort((a, b) => dec(b.soldWeek).cmp(dec(a.soldWeek)))
      .slice(0, 3)
    if (!best.length) continue
    const line = best[day % best.length]
    used.add(line.vegetableId)
    topics.push({
      kind,
      friend: vegetableSlug(line.nameEn),
      vegetable: { ...line, id: line.vegetableId, baseUnit: line.unit },
      price: line.currentPrice,
      cost: line.cost,
      suggested: line.suggested,
      stock: line.stock,
    })
  }
  return topics.slice(0, MOST)
}

/** Only true and useful things: no "market went up" when the price is right already. */
function says(kind: (typeof OWNER_ORDER)[number], line: DailyPriceLine): boolean {
  const price = line.currentPrice == null ? null : dec(line.currentPrice)
  switch (kind) {
    case 'BELOW_COST':
      return price !== null && line.cost != null && price.lt(line.cost)
    case 'NO_PRICE':
      return price === null && dec(line.stock).gt(0)
    case 'BELOW_CITY':
    case 'MARKET_UP':
      return price !== null && dec(line.suggested).gt(price)
    case 'MARKET_DOWN':
      return price !== null && dec(line.suggested).lt(price)
    default:
      return dec(line.stock).gt(0)
  }
}

/** For staff: what is sold out or nearly gone. */
export function staffTopics(catalog: StaffCatalogItem[]): Topic[] {
  const sold = catalog.filter((item) => item.available && !isNotSoldYet(item) && canSpeak(item))
  const isOut = (item: StaffCatalogItem) => dec(item.stock).lte(0)
  const pick = (kind: 'SOLD_OUT' | 'LOW_STOCK', items: StaffCatalogItem[], count: number) =>
    items.slice(0, count).map<Topic>((item) => ({
      kind,
      friend: vegetableSlug(item.nameEn),
      vegetable: { ...item, id: Number(item.id) },
      stock: item.stock,
    }))
  const out = sold.filter(isOut)
  const low = sold.filter((item) => !isOut(item) && isLowStock(item.stock, item.baseUnit))
  return [...pick('SOLD_OUT', out, 2), ...pick('LOW_STOCK', low, MOST)].slice(0, MOST)
}
