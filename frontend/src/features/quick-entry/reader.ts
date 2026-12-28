/**
 * Reads prices or new stock the way people write and say them: "कांदा 30 बटाटा 25", "50 kg kanda 18",
 * "प्याज पचास किलो अठारह रुपये". It works on this phone with fixed rules: no AI, and nothing is sent anywhere.
 */
import { VEGETABLE_SYNONYMS } from '@/data/vegetable-synonyms'
import { vegetableSlug } from '@/features/catalog/vegetableImages'
import type { BaseUnit } from '@/features/catalog/types'
import { dec } from '@/lib/money'
import {
  isWithinEditDistanceOne,
  normalizeDevanagari,
  normalizeSearchText,
  toPhoneticKey,
} from '@/utils/vegetable-search'
import { NumberBuilder, numberWord } from './numberWords'

export type EntryKind = 'prices' | 'stock'

export interface ReaderVegetable {
  id: string | number
  nameEn: string
  nameMr?: string | null
  nameHi?: string | null
  baseUnit: BaseUnit
}

export interface Entry {
  id: number
  /** What a unit is sold for. */
  price?: string
  /** How much has come, in the vegetable's own unit. */
  quantity?: string
  /** What a unit was bought for. */
  rate?: string
  /** Set when it should be looked at once more: the words as they were said. */
  check?: string
}

export interface Reading {
  entries: Entry[]
  transport?: string
  /** What could not be understood. */
  unread: string[]
  /** The word at the very end that has no number yet: what somebody is looking for while typing. */
  tail: string
}

type Unit = BaseUnit | 'G' | 'QUINTAL' | 'DOZEN' | 'PACK'
type NumberKind = 'plain' | 'amount' | 'money' | 'total'
interface NumberToken {
  type: 'number'
  value: number
  said: string
  kind: NumberKind
  unit?: Unit
  /** "50 kg each", "50 किलोची": how much is in one sack. */
  isEach?: boolean
  /** The amount was worked out from sacks: what one of them holds. */
  inside?: number
}
type Token =
  | NumberToken
  | { type: 'word'; said: string }
  | { type: 'unit'; unit: Unit; said: string; isOf?: boolean }
  | { type: 'money' | 'per' | 'at' | 'total' | 'comma' | 'times'; said: string }

const MAX_NUMBER = 99_999
const LONGEST_NAME = 4
const TRANSPORT = 'transport'

const words = (text: string) => new Set(text.trim().split(/\s+/).map(normalizeDevanagari))

const UNITS: Array<[Unit, Set<string>]> = [
  ['KG', words('kg kgs kilo kilos kilogram kilograms किलो किलोग्राम किलोग्रॅम कि किग्रॅ किग्रा')],
  ['G', words('g gm gms gram grams ग्रॅम ग्राम')],
  ['BUNCH', words('bunch bunches judi jodi gaddi जुडी जुड्या जुडीचा गड्डी गड्डियां')],
  ['PIECE', words('pc pcs piece pieces nag नग पीस')],
  ['QUINTAL', words('quintal quintals क्विंटल')],
  ['DOZEN', words('dozen डझन दर्जन')],
  // How much is in one of these only the person knows.
  [
    'PACK',
    words(
      'bag bags sack sacks crate crates box boxes gunny पोते पोती गोणी गोण्या बोरी बोरे क्रेट डाग पेटी कट्टा',
    ),
  ],
]
const MONEY = words('rs re rupee rupees rupaye rupaya inr रु रुपी')
const TOTAL = words('total ekun kul एकूण कुल टोटल')
const PER = words('per प्रति प्रत्येकी each')
const AND = words('and aani ani aur आणि और अन तसेच')
/** "50 किलो वाली 3 बोरी" and "50 किलो की 3 बोरी": the weight of one sack. */
const OF_THAT_SIZE = words('वाला वाली वाले वाल्या wala wali wale')
const OF = words('of का की के ka ki ke')
/** "किलोची" is "of a kilo". */
const OF_ENDING = /(?:च्या|चा|चि|चे)$/
const TRANSPORT_WORDS = words(
  'transport freight hamali tempo ट्रान्सपोर्ट ट्रांसपोर्ट भाडे भाडं भाड़ा हमाली वाहतूक टेम्पो',
)
/** Said around the names and numbers without changing them. */
const FILLERS =
  words(`the is at for of to in a price prices rate rates bhav bhaav dar daam dam kimat keemat today aaj
  ka ki ke ko la ne cha chi che please set put add new now make kar kara karo do it
  का की के को ला ने चा ची चे च्या भाव भावाने दर दराने दाम रेट रेटने किंमत कीमत आज आजचा आजची आजचे आता अब कर करा करो करून ठेवा लावा लिहा
  है हैं हो आहे आहेत वाला वाली नवीन नया नई माल आला आली आया आई घेतला घेतले घेतली लिया खरेदी खरीदा bought got came stock`)
/**
 * "All leafy ones 2 rupees more" and "tomato 5% less" are requests, not prices. Read as prices they would be badly wrong,
 * so they are left for the AI.
 */
const REQUEST_WORDS =
  words(`all every everything more less dearer cheaper costlier raise increase reduce decrease lower
  higher plus minus percent sagle saglya sagla sarva sab sabhi sare vadhav vadhava kami badhao badha ghatao ghata
  सगळे सगळ्या सगळी सगळ्यांचा सर्व वाढव वाढवा वाढवून कमी जास्त महाग स्वस्त टक्के टक्क्यांनी
  सब सभी सारे सारी बढ़ा बढ़ाओ बढ़ाएं बढ़ाकर घटा घटाओ घटाएं घटाकर कम ज़्यादा महंगा महंगे सस्ता सस्ते प्रतिशत फीसदी`)
const isRequest = (line: string) =>
  /%|\+\s*\d/.test(line) ||
  line.split(/[^\p{L}\p{M}]+/u).some((word) => word && REQUEST_WORDS.has(normalizeDevanagari(word)))
/** Before "दो" these make a request ("कर दो"), not the number two. */
const ASKING = words('कर रख लगा लिख बना डाल दे बता')
const CASE_ENDING = /(?:साठी|च्या|ला|ना|चा|चि|चे|ने|नि)$/
const isDevanagari = (word: string) => /\p{Script=Devanagari}/u.test(word)

const NUMBER = /^(?:\d{1,3}(?:,\d{2,3})*,\d{3}(?!\d)|\d+)(?:\.\d+)?|^\.\d+/
const FRACTION = /^([13])\/([24])(?!\d)/
const HALVES: Record<string, string> = { '½': '.5', '¼': '.25', '¾': '.75' }

/** The text in small pieces: numbers with what they stand for, units, words and signs. */
function tokens(line: string): Token[] {
  const out: Token[] = []
  const numbers = new NumberBuilder((value, said) =>
    out.push({ type: 'number', value, said, kind: 'plain' }),
  )
  let rest = line
  let before = ''
  while (rest) {
    const fraction = FRACTION.exec(rest)
    const number = fraction ? null : NUMBER.exec(rest)
    const word = /^[\p{L}\p{M}]+/u.exec(rest)?.[0]
    if (fraction) {
      numbers.digits(Number(fraction[1]) / Number(fraction[2]), fraction[0])
      rest = rest.slice(fraction[0].length)
    } else if (number) {
      numbers.digits(Number(number[0].replaceAll(',', '')), number[0])
      rest = rest.slice(number[0].length)
    } else if (word) {
      const clean = normalizeDevanagari(word)
      const value = clean === 'दो' && ASKING.has(before) ? null : numberWord(word)
      if (value) numbers.word(value, word)
      else {
        numbers.end()
        // "की" (of) is not "कि" (short for a kilo).
        const unitOf = (name: string) =>
          word === 'की' ? undefined : UNITS.find(([, names]) => names.has(name))?.[0]
        const isOf = !unitOf(clean) && OF_ENDING.test(clean)
        const unit = unitOf(isOf ? clean.replace(OF_ENDING, '') : clean)
        // "कि.ग्रॅ." is one unit in two pieces.
        const last = out.at(-1)
        if (unit === 'G' && last?.type === 'unit' && last.said === 'कि') last.said += '.'
        else if (/^ग्र(?:ॅ|ा)$/.test(clean) && last?.type === 'unit') last.said += '.'
        else if (unit) out.push({ type: 'unit', unit, said: word, isOf })
        else if (clean === 'x') out.push({ type: 'times', said: word })
        else if (MONEY.has(clean) || clean.startsWith('रुप')) out.push({ type: 'money', said: word })
        else if (TOTAL.has(clean)) out.push({ type: 'total', said: word })
        else if (PER.has(clean)) out.push({ type: 'per', said: word })
        else if (AND.has(clean)) out.push({ type: 'comma', said: word })
        else if (!(clean === 'दो' && ASKING.has(before))) out.push({ type: 'word', said: word })
      }
      before = clean
      rest = rest.slice(word.length)
    } else {
      const sign = rest[0]
      if (sign.trim()) numbers.end()
      if (sign === '₹') out.push({ type: 'money', said: sign })
      else if (sign === '@') out.push({ type: 'at', said: sign })
      else if (sign === '=') out.push({ type: 'total', said: sign })
      else if (sign === '×' || sign === '*') out.push({ type: 'times', said: sign })
      else if (sign === '/' && rest[1] !== '-') out.push({ type: 'per', said: sign })
      else if (sign === ',') out.push({ type: 'comma', said: sign })
      rest = rest.slice(sign.length)
    }
  }
  numbers.end()
  return markNumbers(out)
}

/** Gives every number its meaning from the signs and units around it, and takes those out. */
function markNumbers(list: Token[]): Token[] {
  const out: Token[] = []
  for (let i = 0; i < list.length; i++) {
    const token = list[i]
    if (token.type !== 'number') {
      out.push(token)
      continue
    }
    const sign = out.at(-1)
    if (sign && ['money', 'at', 'total'].includes(sign.type)) {
      token.kind = sign.type === 'total' ? 'total' : 'money'
      out.pop()
      // "total ₹ 900" has two signs.
      if (out.at(-1)?.type === 'total') {
        token.kind = 'total'
        out.pop()
      }
    } else if (sign?.type === 'per') {
      // "प्रत्येकी 50 किलो"
      token.isEach = true
      out.pop()
    }
    if (list[i + 1]?.type === 'money') {
      if (token.kind === 'plain') token.kind = 'money'
      i++
    }
    const isPer = list[i + 1]?.type === 'per'
    if (isPer) i++
    const unit = list[i + 1]
    if (unit?.type === 'unit') {
      token.unit = unit.unit
      // "30 rs kilo" and "30/kg" are a price for one kilo; "30 kilo" is an amount.
      if (token.kind === 'plain') token.kind = isPer ? 'money' : 'amount'
      token.said += ` ${unit.said}`
      if (unit.isOf) token.isEach = true
      i++
    } else if (isPer) token.isEach = true
    i += markPack(token, list, i + 1)
    out.push(token)
  }
  return fillPacks(out.filter((token) => ['number', 'word', 'comma'].includes(token.type)))
}

/** Looks at the words behind a number to find out what is in one sack. Gives back how many of them are used up. */
function markPack(token: NumberToken, list: Token[], at: number): number {
  const [first, second, third] = list.slice(at, at + 3)
  const word = first?.type === 'word' ? normalizeDevanagari(first.said) : ''
  const isWeight = (one: Token | undefined) => one?.type === 'unit' && one.unit !== 'PACK'
  if (token.unit && token.unit !== 'PACK') {
    // "50 kg each", "50 kg per crate", "50 kilos in each", "50 किलो वाली", "50 किलो की 3 बोरी"
    if (first?.type === 'per') {
      token.isEach = true
      return second?.type === 'unit' ? 2 : 1
    }
    if (word === 'in' && second?.type === 'per') {
      token.isEach = true
      return 2
    }
    const isPack = second?.type === 'number' && third?.type === 'unit' && third.unit === 'PACK'
    if (OF_THAT_SIZE.has(word) || (OF.has(word) && isPack)) token.isEach = true
    return 0
  }
  // "3 sacks of 50 kg" and "3 x 50 kg". "50 x 18" without a weight is an amount and its rate.
  if (second?.type !== 'number' || !isWeight(third)) return 0
  if (first?.type === 'times') {
    token.unit = 'PACK'
    token.kind = 'amount'
    second.isEach = true
    return 1
  }
  if (token.unit === 'PACK' && OF.has(word)) second.isEach = true
  return 0
}

/** "3 sacks of onion, 50 kg each" is 150 kg of onion. Without "each" nobody can know, so those stay as they are. */
function fillPacks(list: Token[]): Token[] {
  const out = [...list]
  const isPack = (one: Token | undefined): one is NumberToken =>
    one?.type === 'number' && one.kind === 'amount' && one.unit === 'PACK'
  for (const one of list) {
    if (one.type !== 'number' || !one.isEach || one.unit === 'PACK') continue
    if (one.kind !== 'amount' && one.kind !== 'plain') continue
    const at = out.indexOf(one)
    // Mostly the sacks come first, but "50 किलोची 3 पोती" is said as well.
    const sacks =
      out.slice(0, at).filter(isPack).at(-1) ??
      out.slice(at + 1).find((other) => other.type === 'number')
    if (!isPack(sacks)) continue
    sacks.value *= one.value
    sacks.unit = one.unit
    sacks.inside = one.value
    sacks.said += ` ${one.said}`
    out.splice(at, 1)
    if (out[at - 1]?.type === 'comma') out.splice(at - 1, 1)
  }
  return out
}

/** Sounds alike, whatever the spelling: "kothimbeer" and "kothimbir", "लसूण" and "लसुन". */
const sound = (word: string) =>
  isDevanagari(word) ? normalizeDevanagari(word) : toPhoneticKey(word)

/** The word without its ending: "कांद्याचा" and "कांदा" both give "कांद". */
function stem(word: string): string {
  if (!isDevanagari(word)) return sound(word)
  const short = normalizeDevanagari(word).replace(CASE_ENDING, '')
  return short.replace(/\u0902$/, '').replace(/(?:्या|[ािेो])$/, '')
}

type Owner = ReaderVegetable | null
interface Names {
  exact: Map<string, Owner>
  stems: Map<string, Owner>
  /** First words exactly as they are written, to tell "maka" from "make". */
  spelled: Set<string>
}

/** Every name of every vegetable. A word we know that the shop does not sell is there too, with nobody behind it. */
function collectNames(vegetables: ReaderVegetable[]): Names {
  const exact = new Map<string, Owner>()
  const stems = new Map<string, Owner>()
  const spelled = new Set<string>()
  const add = (name: string | null | undefined, owner: Owner) => {
    const parts = normalizeSearchText(name ?? '')
      .split(' ')
      .filter(Boolean)
    if (parts.length === 0) return
    spelled.add(normalizeDevanagari(parts[0]))
    const key = parts.map(sound).join('')
    if (!exact.has(key)) exact.set(key, owner)
    const short = parts.map(stem).join('')
    if (short.length >= 3 && !stems.has(short)) stems.set(short, owner)
  }
  // The shop's own names come first, so that they win over the everyday words of another vegetable.
  for (const veg of vegetables) {
    const [first, inside] = veg.nameEn.split(/[()]/)
    for (const name of [veg.nameEn, first, inside, veg.nameMr, veg.nameHi]) add(name, veg)
  }
  const bySlug = new Map(vegetables.map((veg) => [vegetableSlug(veg.nameEn), veg]))
  for (const [slug, synonyms] of Object.entries(VEGETABLE_SYNONYMS)) {
    for (const name of [slug, ...synonyms]) add(name, bySlug.get(slug) ?? null)
  }
  return { exact, stems, spelled }
}

type Named = { owner: Owner | typeof TRANSPORT; length: number }

/** The longest name that starts at this word. */
function nameAt(list: Token[], at: number, names: Names): Named | null {
  const said: string[] = []
  for (let i = at; i < list.length && said.length < LONGEST_NAME; i++) {
    const token = list[i]
    if (token.type !== 'word') break
    said.push(token.said)
  }
  const first = normalizeDevanagari(said[0])
  if (FILLERS.has(first) && !names.spelled.has(first)) return null
  const find = (map: Map<string, Owner>, key: (word: string) => string) => {
    for (let length = said.length; length > 0; length--) {
      const owner = map.get(said.slice(0, length).map(key).join(''))
      if (owner !== undefined) return { owner, length }
    }
    return null
  }
  const found = find(names.exact, sound) ?? find(names.stems, stem)
  if (found) return found
  if (TRANSPORT_WORDS.has(first)) return { owner: TRANSPORT, length: 1 }
  // One wrong letter in a longer word, when only one vegetable is that close.
  const typed = sound(said[0])
  if (typed.length < 5) return null
  const close = new Set<Owner>()
  for (const [key, owner] of names.exact) {
    if (key.length >= 5 && isWithinEditDistanceOne(typed, key)) close.add(owner)
  }
  return close.size === 1 ? { owner: [...close][0], length: 1 } : null
}

interface Group {
  owner: Owner | typeof TRANSPORT | 'unknown'
  said: string[]
  numbers: NumberToken[]
  /** A word stood beside the name that we do not know: "cherry tomato" is perhaps not our tomato. */
  extra: boolean
}

/** Names with the numbers that belong to them. */
function groups(list: Token[], kind: EntryKind, names: Names): Group[] {
  type Piece = Group | NumberToken | 'comma'
  const pieces: Piece[] = []
  for (let i = 0; i < list.length;) {
    const token = list[i]
    if (token.type === 'number') pieces.push(token)
    if (token.type === 'comma') pieces.push('comma')
    if (token.type !== 'word') {
      i++
      continue
    }
    const named = nameAt(list, i, names)
    const last = pieces.at(-1)
    const beside = typeof last === 'object' && 'owner' in last ? last : null
    if (named) {
      const said = list.slice(i, i + named.length).map((part) => part.said)
      // "देशी टोमॅटो": the unknown word belongs to the name behind it.
      if (beside?.owner === 'unknown') {
        Object.assign(beside, { owner: named.owner, said: [...beside.said, ...said], extra: true })
      } else pieces.push({ owner: named.owner, said, numbers: [], extra: false })
      i += named.length
      continue
    }
    if (!FILLERS.has(normalizeDevanagari(token.said))) {
      if (beside) {
        beside.said.push(token.said)
        beside.extra = true
      } else pieces.push({ owner: 'unknown', said: [token.said], numbers: [], extra: false })
    }
    i++
  }

  const found = pieces.filter((piece): piece is Group => piece !== 'comma' && 'owner' in piece)
  const numbersFirst = typeof pieces[0] === 'object' && 'type' in pieces[0]
  let left: Group | null = null
  let between: Array<NumberToken | 'comma'> = []
  for (const piece of [...pieces, null]) {
    if (piece && (piece === 'comma' || 'type' in piece)) {
      between.push(piece)
      continue
    }
    const cut =
      piece === null || !left
        ? piece === null
          ? between.length
          : 0
        : split(left, between, kind, numbersFirst)
    const isNumber = (part: NumberToken | 'comma'): part is NumberToken => part !== 'comma'
    left?.numbers.push(...between.slice(0, cut).filter(isNumber))
    piece?.numbers.push(...between.slice(cut).filter(isNumber))
    left = piece
    between = []
  }
  return found
}

/** How many of the numbers between two names belong to the name on the left. */
function split(
  left: Group,
  between: Array<NumberToken | 'comma'>,
  kind: EntryKind,
  numbersFirst: boolean,
): number {
  // "कांदा 50 kg, 18 रुपये, बटाटा ...": the comma before the next name ends what belongs to the onions.
  if (!numbersFirst && between.at(-1) === 'comma') return between.length
  const isAmount = (part: NumberToken | 'comma') => part !== 'comma' && part.kind === 'amount'
  const hasAmount = left.numbers.some(isAmount)
  // "50 kg कांदा 18 30 kg बटाटा 15": the rate stays with the onions, the next amount starts the potatoes.
  const next = between.findIndex(isAmount)
  if (numbersFirst && hasAmount && next >= 0) return next
  // "50 kg कांदा, 30 kg बटाटा": the comma parts them, unless it only stands between a name and its number.
  const comma = between.indexOf('comma')
  if (comma >= 0 && (left.numbers.length > 0 || comma > 0)) return comma
  if (!numbersFirst) return between.length
  if (kind === 'prices' && !hasAmount) return 0
  return Math.min(1, between.length)
}

/** The amount in the vegetable's own unit, or null when the units do not fit. */
function inOwnUnit(value: number, unit: Unit | undefined, own: BaseUnit) {
  if (unit === undefined || unit === own) return dec(value)
  if (own === 'KG' && unit === 'G') return dec(value).div(1000)
  if (own === 'KG' && unit === 'QUINTAL') return dec(value).mul(100)
  if (own === 'PIECE' && unit === 'DOZEN') return dec(value).mul(12)
  return null
}

const short = (value: ReturnType<typeof dec>, places: number) =>
  value.gt(0) && value.lte(MAX_NUMBER) ? value.toDecimalPlaces(places).toString() : undefined

function readPrice(numbers: NumberToken[], own: BaseUnit): Omit<Entry, 'id'> & { isSure: boolean } {
  const prices = numbers.filter(({ kind }) => kind !== 'amount')
  const amount = numbers.find(({ kind }) => kind === 'amount')
  // "कांदा 30 किलो" with nothing else is thirty rupees a kilo.
  const only = prices.length === 0 && amount && amount.unit === own ? amount : undefined
  const said = prices.find(({ kind }) => kind === 'money') ?? prices.at(-1) ?? only
  if (!said) return { isSure: false }
  // "₹20 for 500 g" is ₹40 a kilo, and so is "₹20 per 500 g".
  const per = said === only ? dec(1) : inOwnUnit(1, said.unit, own)
  const pack = amount && amount !== only ? inOwnUnit(amount.value, amount.unit, own) : dec(1)
  if (!per || !pack || pack.lte(0)) return { isSure: false }
  return {
    price: short(dec(said.value).div(per).div(pack), 2),
    isSure: prices.length <= 1 && numbers.length <= 2,
  }
}

function readStock(numbers: NumberToken[], own: BaseUnit): Omit<Entry, 'id'> & { isSure: boolean } {
  // Sacks without a weight: nothing here is certain, not even which number is the rate.
  if (numbers.some(({ kind, unit }) => kind === 'amount' && unit === 'PACK'))
    return { isSure: false }
  const amount =
    numbers.find(({ kind }) => kind === 'amount') ?? numbers.find(({ kind }) => kind === 'plain')
  const quantity = amount && inOwnUnit(amount.value, amount.unit, own)
  const others = numbers.filter((number) => number !== amount)
  const total = others.find(({ kind }) => kind === 'total')
  const said =
    others.find(({ kind }) => kind === 'money') ?? others.find((number) => number !== total)
  const left = others.filter((number) => number !== said && number !== total)
  // "₹900 a sack" is ₹18 a kilo when 50 kilos are in it.
  const per =
    said?.unit === 'PACK' && amount?.inside
      ? inOwnUnit(amount.inside, amount.unit, own)
      : said && inOwnUnit(1, said.unit, own)
  let rate = said && per?.gt(0) ? dec(said.value).div(per) : null
  if (!rate && total && quantity?.gt(0)) rate = dec(total.value).div(quantity)
  // A bill has the amount, the rate and what they make together: "50 28 1400".
  const isWorkedOut = (value: number) =>
    !!rate && !!quantity && quantity.mul(rate).minus(value).abs().lte(1)
  return {
    quantity: quantity ? short(quantity, 3) : undefined,
    rate: rate ? short(rate, 2) : undefined,
    isSure:
      (!amount || !!quantity) &&
      !amount?.inside &&
      left.every(({ value }) => isWorkedOut(value)) &&
      (!said || !total || isWorkedOut(total.value)),
  }
}

/** The reader for these vegetables. Making it takes a moment, so make it once per list. */
export function createReader(vegetables: ReaderVegetable[]) {
  const names = collectNames(vegetables)

  return (text: string, kind: EntryKind): Reading => {
    const clean = text
      .normalize('NFC')
      .toLowerCase()
      .replace(/[०-९]/g, (digit) => String(digit.charCodeAt(0) - 0x966))
      .replace(/[½¼¾]/g, (half) => HALVES[half])
    const entries = new Map<number, Entry>()
    const reading: Reading = { entries: [], unread: [], tail: '' }

    const isAsking = (line: string) => kind === 'prices' && isRequest(line)
    const lines = clean
      .split(/[\n;|।]+/)
      .flatMap((line) => (isAsking(line) ? line.split(',') : [line]))
    for (const line of lines) {
      if (isAsking(line)) {
        reading.unread.push(line.trim())
        reading.tail = ''
        continue
      }
      const list = tokens(line)
      const found = groups(list, kind, names)
      reading.tail = ''
      for (const group of found) {
        const said = [...group.said, ...group.numbers.map((number) => number.said)].join(' ')
        const isLast = group === found.at(-1) && group.numbers.length === 0
        if (group.owner === TRANSPORT) {
          const cost = group.numbers.find(({ kind: is }) => is !== 'amount')
          if (cost) reading.transport = short(dec(cost.value), 2)
          continue
        }
        if (isLast) {
          reading.tail = said
          continue
        }
        if (group.numbers.length === 0) {
          // "कांदा, मिरची 40": a name without a number is nothing to save, and a stray word neither.
          if (group.owner !== 'unknown') reading.unread.push(said)
          continue
        }
        if (group.owner === 'unknown' || group.owner === null) {
          reading.unread.push(said)
          continue
        }
        const own = group.owner.baseUnit
        const { isSure, ...values } =
          kind === 'prices' ? readPrice(group.numbers, own) : readStock(group.numbers, own)
        if (Object.values(values).every((value) => value === undefined)) {
          reading.unread.push(said)
          continue
        }
        const id = Number(group.owner.id)
        // Said again: the last word counts. It also goes to the end, where people look.
        entries.delete(id)
        entries.set(id, { id, ...values, ...((!isSure || group.extra) && { check: said }) })
      }
      if (found.length === 0 && list.some((token) => token.type === 'number')) {
        reading.unread.push(line.trim())
      }
    }
    reading.entries = [...entries.values()]
    return reading
  }
}
