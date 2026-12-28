/**
 * The rate board beside the shopping list. The text the customer sees is the only list: a tap on the board writes a
 * line in it ("500 g Onion"), and the board reads its own lines back to show what is already there.
 */
import type { TFunction } from 'i18next'
import { formatQtyWithUnit } from '@/lib/i18nFormatters'
import { dec } from '@/lib/money'
import { LIST_MAX_COUNT, limitToStock, type PackPlan } from './listToBasket'
import { sortPublicOptions } from './shopHelpers'
import type { PublicVegetable } from './types'

/** A number, a unit, or both together: "2", "500g", "किलो". */
const AMOUNT =
  /^(?:[\d०-९.,/½¼¾]+)?(?:kg|kilo|g|gms?|grams?|bunch|bunches|pcs?|pieces?|half|pav|paav|किलो|कि\.?ग्रॅ\.?|कि\.?ग्रा\.?|ग्रॅम|ग्राम|जुडी|गड्डी|नग|पीस|पाव|अर्धा|आधा)?$/i

/**
 * The pack that a tap adds, and how many of them there are at most: the usual pack, or a smaller one when that is all
 * there is. Null when there is not even that.
 */
export function tapPack(veg: PublicVegetable): PackPlan | null {
  const packs = sortPublicOptions(veg.options)
    .filter((option) => option.price != null && dec(option.quantityInBaseUnit).gt(0))
    .flatMap((option) => limitToStock(veg, { option, count: LIST_MAX_COUNT }) ?? [])
  return packs.find(({ option }) => option.defaultOption) ?? packs.at(-1) ?? null
}

/** So many packs in words, with plain spaces so that the list can be read back: "500 g", "1.5 kg", "2 जुडी". */
export function amountText(veg: PublicVegetable, count: number, t: TFunction): string {
  const quantity = dec(tapPack(veg)?.option.quantityInBaseUnit ?? 1).mul(count)
  const text =
    veg.baseUnit === 'KG' && quantity.lt(1)
      ? formatQtyWithUnit(quantity.mul(1000), 'g', t)
      : formatQtyWithUnit(quantity, veg.baseUnit, t)
  return text.replaceAll('\u00A0', ' ')
}

/** A line of the board: where it stands in the text and how many packs it says. */
export interface BoardLine {
  at: number
  count: number
}

/** The lines in the text that say exactly what the board writes, by vegetable. `line` is how the board writes one. */
export function readBoardLines(
  text: string,
  choices: PublicVegetable[],
  name: (veg: PublicVegetable) => string,
  line: (veg: PublicVegetable, count: number) => string,
): Map<number, BoardLine> {
  const found = new Map<number, BoardLine>()
  text.split('\n').forEach((written, at) => {
    const clean = written.trim()
    for (const veg of choices) {
      if (!clean.endsWith(name(veg))) continue
      for (let count = 1; count <= LIST_MAX_COUNT; count++) {
        if (line(veg, count) === clean) found.set(veg.id, { at, count })
      }
    }
  })
  return found
}

/** Number of the line the cursor is on. */
export const lineAt = (text: string, cursor: number) => text.slice(0, cursor).split('\n').length - 1

/** What is typed on a line, as the amount and the name: "2 kg on" gives "2 kg" and "on". */
export function splitLine(line: string): { amount: string; word: string } {
  const parts = line.split(/\s+/).filter(Boolean)
  return {
    amount: parts.filter((part) => AMOUNT.test(part)).join(' '),
    word: parts.filter((part) => !AMOUNT.test(part)).join(' '),
  }
}

/** The text with some lines changed, taken out (null) or added (beyond the end), and a new line to go on writing. */
export function withLines(
  text: string,
  changes: ReadonlyArray<readonly [at: number, line: string | null]> = [],
): string {
  const lines: Array<string | null> = text.split('\n')
  for (const [at, line] of changes) lines[Math.min(at, lines.length)] = line
  const kept = lines.filter((line) => line?.trim())
  return kept.length > 0 ? `${kept.join('\n')}\n` : ''
}
