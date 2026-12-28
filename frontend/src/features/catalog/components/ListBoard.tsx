import { useCallback, useId, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Minus } from 'lucide-react'
import { VegetableImage } from '@/components/VegetableImage'
import { boardColour, formatBoardPrice, groupForBoard } from '@/features/pricing/priceBoard'
import { useVegetableName } from '@/hooks/useVegetableName'
import { translateCategory } from '@/lib/i18nFormatters'
import { cn } from '@/lib/utils'
import {
  amountText,
  lineAt,
  readBoardLines,
  splitLine,
  tapPack,
  withLines,
  type BoardLine,
} from '../listBoard'
import { filterVegetablesBySearch } from '../shopHelpers'
import type { PublicVegetable } from '../types'

interface ListBoardProps {
  /** What can be bought now. */
  choices: PublicVegetable[]
  text: string
  /** Where the customer is typing in the text. */
  cursor: number
  onWrite: (text: string) => void
  className?: string
}

const ON_DARK =
  'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-amber-300'

/**
 * Today's rates beside the shopping list. A tap writes a vegetable in the list, the next tap adds a pack, and the
 * minus takes one away. While the customer types, only what fits that word is shown, and a tap finishes the line.
 */
export function ListBoard({ choices, text, cursor, onWrite, className }: ListBoardProps) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const titleId = useId()
  /** The last change in words, for who cannot see the list. */
  const [said, setSaid] = useState('')

  const line = useCallback(
    (veg: PublicVegetable, count: number) => `${amountText(veg, count, t)} ${name(veg)}`,
    [name, t],
  )
  const onBoard = useMemo(() => choices.filter((veg) => tapPack(veg)), [choices])
  const inList = useMemo(
    () => readBoardLines(text, onBoard, name, line),
    [text, onBoard, name, line],
  )

  const here = lineAt(text, cursor)
  const isFinished = [...inList.values()].some(({ at }) => at === here)
  const typed = splitLine(isFinished ? '' : (text.split('\n')[here] ?? ''))
  const found = typed.word ? filterVegetablesBySearch(onBoard, typed.word) : onBoard

  const change = (veg: PublicVegetable, by: 1 | -1) => {
    const mine = inList.get(veg.id)
    const count = (mine?.count ?? 0) + by
    const isTyping = by > 0 && typed.word !== ''
    const words =
      isTyping && typed.amount
        ? `${typed.amount} ${name(veg)}`
        : count > 0
          ? line(veg, count)
          : null
    onWrite(
      withLines(text, [
        // What was being typed is this vegetable, so its line is finished or gives way to the one that is there.
        ...(isTyping ? [[here, null] as const] : []),
        [mine?.at ?? (isTyping ? here : Infinity), words],
      ]),
    )
    setSaid(words ?? '')
  }

  const tiles = (vegetables: PublicVegetable[]) => (
    <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-4">
      {vegetables.map((veg) => (
        <Tile key={veg.id} veg={veg} mine={inList.get(veg.id)} onChange={(by) => change(veg, by)} />
      ))}
    </ul>
  )

  return (
    <section
      aria-labelledby={titleId}
      data-testid="list-board"
      className={cn('wood-frame flex flex-col overflow-hidden bg-[#122017] text-white', className)}
    >
      <div className="flex min-h-12 items-center justify-between gap-3 border-b border-white/12 px-3">
        <h3 id={titleId} className="font-display text-base font-extrabold text-amber-300">
          {t('shopList.boardTitle')}
        </h3>
        {typed.word ? (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onWrite(withLines(text))}
            className={cn('min-h-11 text-sm font-semibold underline underline-offset-4', ON_DARK)}
          >
            {t('common.list.showAll', { count: onBoard.length })}
          </button>
        ) : (
          <p className="text-sm text-white/80">{t('shopList.boardHint')}</p>
        )}
      </div>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-2.5">
        {found.length === 0 && (
          <p className="py-6 text-center text-sm text-white/80">
            {t('staff.pricing.boardNotFound')}
          </p>
        )}
        {typed.word
          ? tiles(found)
          : groupForBoard(found).map(([category, vegetables]) => (
              <div key={category} className="space-y-2">
                <h4 className="flex items-center gap-2 text-sm font-bold text-white/90">
                  <span
                    aria-hidden
                    className={cn('size-2.5 rounded-full', boardColour(category))}
                  />
                  {translateCategory(category, t)}
                </h4>
                {tiles(vegetables)}
              </div>
            ))}
      </div>
      <p role="status" className="sr-only">
        {said}
      </p>
    </section>
  )
}

/** One vegetable with its price, and how much of it is in the list. */
function Tile({
  veg,
  mine,
  onChange,
}: {
  veg: PublicVegetable
  mine?: BoardLine
  onChange: (by: 1 | -1) => void
}) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  return (
    <li className="relative min-w-0">
      <button
        type="button"
        // The cursor stays in the list, so that the customer can go on typing.
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => onChange(1)}
        disabled={mine && mine.count >= (tapPack(veg)?.count ?? 0)}
        data-testid={`list-tile-${veg.id}`}
        className={cn(
          'flex size-full flex-col overflow-hidden rounded-xl border text-left transition-colors',
          mine ? 'border-amber-300 bg-white/15' : 'border-white/12 bg-white/7 hover:bg-white/15',
          ON_DARK,
        )}
      >
        <span className="relative block w-full">
          <VegetableImage
            nameEn={veg.nameEn}
            imageUrl={veg.imageUrl}
            category={veg.category}
            alt=""
            size="card"
            shownWidth="7rem"
            className="rounded-none! border-0!"
          />
          <span className="price-tag money-num font-display absolute right-0 bottom-1 bg-amber-300 py-1 pr-1.5 pl-3.5 text-sm leading-none font-extrabold text-[#122017]">
            {formatBoardPrice(veg.pricePerUnit!)}
            <span className="text-xs font-semibold">
              /{t(`units.${veg.baseUnit}`, { defaultValue: veg.baseUnit })}
            </span>
          </span>
        </span>
        <span className="flex flex-1 flex-col gap-0.5 p-1.5 text-[0.8125rem] leading-tight font-semibold">
          <span className="break-words">{name(veg)}</span>
          {mine && (
            <span className="mt-auto flex items-center gap-1 text-amber-300">
              <Check className="size-3.5 shrink-0" aria-hidden />
              <span className="sr-only">
                {t('shopList.inList', { amount: amountText(veg, mine.count, t) })}
              </span>
              <span aria-hidden>{amountText(veg, mine.count, t)}</span>
            </span>
          )}
        </span>
      </button>
      {mine && (
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onChange(-1)}
          aria-label={t('shopList.less', { name: name(veg) })}
          className={cn(
            'absolute top-0 left-0 flex size-11 items-center justify-center rounded-xl',
            ON_DARK,
          )}
        >
          <span className="flex size-7 items-center justify-center rounded-full bg-[#122017] text-white shadow-md">
            <Minus className="size-4" aria-hidden />
          </span>
        </button>
      )}
    </li>
  )
}
