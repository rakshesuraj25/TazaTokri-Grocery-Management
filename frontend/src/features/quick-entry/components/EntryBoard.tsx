import { useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronDown } from 'lucide-react'
import { VegetableImage } from '@/components/VegetableImage'
import type { StaffCatalogItem } from '@/features/catalog/types'
import { isNotSoldYet } from '@/features/catalog/visibility'
import { boardColour } from '@/features/pricing/priceBoard'
import { useVegetableName } from '@/hooks/useVegetableName'
import { translateCategory } from '@/lib/i18nFormatters'
import { cn } from '@/lib/utils'

export const ON_DARK =
  'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-amber-300'

/** What a tile shows: the tag on the photo and a line below the name. */
export interface TileText {
  tag: ReactNode
  /** Filled in now, not saved yet. */
  isNew: boolean
  line?: ReactNode
  /** The same in words, for who cannot see the board. */
  label: string
}

interface EntryBoardProps {
  title: string
  hint: string
  vegetables: StaffCatalogItem[]
  /** While something is typed or only some are asked for: these, without headings. */
  found: StaffCatalogItem[] | null
  onShowAll?: () => void
  tile: (vegetable: StaffCatalogItem) => TileText
  /** The vegetable and the ones after it, in the order they stand on the board. */
  onPick: (id: number, order: number[]) => void
}

/** The shop's rate board to write on: a tap on a vegetable opens its number keys. */
export function EntryBoard({
  title,
  hint,
  vegetables,
  found,
  onShowAll,
  tile,
  onPick,
}: EntryBoardProps) {
  const { t } = useTranslation()
  const [showsNew, setShowsNew] = useState(false)

  const { groups, notSold } = useMemo(() => {
    const byCategory = new Map<string, StaffCatalogItem[]>()
    const unsold: StaffCatalogItem[] = []
    for (const vegetable of vegetables) {
      if (isNotSoldYet(vegetable)) unsold.push(vegetable)
      else
        byCategory.set(vegetable.category, [
          ...(byCategory.get(vegetable.category) ?? []),
          vegetable,
        ])
    }
    return { groups: [...byCategory], notSold: unsold }
  }, [vegetables])

  const shown = found ?? [...groups.flatMap(([, items]) => items), ...(showsNew ? notSold : [])]
  const order = shown.map(({ id }) => Number(id))
  const tiles = (items: StaffCatalogItem[]) => (
    <ul className="grid grid-cols-3 gap-2 sm:grid-cols-[repeat(auto-fill,minmax(8.25rem,1fr))]">
      {items.map((vegetable) => (
        <Tile
          key={vegetable.id}
          vegetable={vegetable}
          text={tile(vegetable)}
          onPick={() => onPick(Number(vegetable.id), order)}
        />
      ))}
    </ul>
  )

  return (
    <section
      aria-label={title}
      data-testid="entry-board"
      className="wood-frame overflow-hidden bg-[#122017] text-white"
    >
      <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-3 border-b border-white/12 px-3 py-1.5">
        <h2 className="font-display text-base font-extrabold text-amber-300">{title}</h2>
        {found && onShowAll ? (
          <button
            type="button"
            onClick={onShowAll}
            className={cn('min-h-11 text-sm font-semibold underline underline-offset-4', ON_DARK)}
          >
            {t('common.list.showAll', { count: vegetables.length })}
          </button>
        ) : (
          <p className="text-sm text-white/80">{hint}</p>
        )}
      </div>
      <div className="space-y-4 p-2.5">
        {found ? (
          found.length > 0 ? (
            tiles(found)
          ) : (
            <p className="py-6 text-center text-sm text-white/80">
              {t('staff.pricing.boardNotFound')}
            </p>
          )
        ) : (
          <>
            {groups.map(([category, items]) => (
              <div key={category} className="space-y-2">
                <h3 className="flex items-center gap-2 text-sm font-bold text-white/90">
                  <span
                    aria-hidden
                    className={cn('size-2.5 rounded-full', boardColour(category))}
                  />
                  {translateCategory(category, t)}
                </h3>
                {tiles(items)}
              </div>
            ))}
            {notSold.length > 0 && (
              <div className="space-y-2">
                <button
                  type="button"
                  aria-expanded={showsNew}
                  onClick={() => setShowsNew((now) => !now)}
                  className={cn(
                    'flex min-h-11 w-full items-center gap-2 rounded-lg px-1 text-left text-sm font-bold text-white/90 hover:bg-white/8',
                    ON_DARK,
                  )}
                >
                  <ChevronDown
                    aria-hidden
                    className={cn('size-4 shrink-0 transition-transform', showsNew && 'rotate-180')}
                  />
                  {t('quickEntry.notSoldYet', { count: notSold.length })}
                </button>
                {showsNew && tiles(notSold)}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  )
}

function Tile({
  vegetable,
  text,
  onPick,
}: {
  vegetable: StaffCatalogItem
  text: TileText
  onPick: () => void
}) {
  const { name } = useVegetableName()
  return (
    <li className="min-w-0">
      <button
        type="button"
        onClick={onPick}
        aria-label={`${name(vegetable)}: ${text.label}`}
        data-testid={`entry-tile-${vegetable.id}`}
        data-new={text.isNew || undefined}
        className={cn(
          'flex size-full flex-col overflow-hidden rounded-xl border text-left transition-colors',
          text.isNew
            ? 'border-amber-300 bg-white/15'
            : 'border-white/12 bg-white/7 hover:bg-white/15',
          ON_DARK,
        )}
      >
        <span className="relative block w-full">
          <VegetableImage
            nameEn={vegetable.nameEn}
            imageUrl={vegetable.imageUrl}
            category={vegetable.category}
            alt=""
            size="card"
            shownWidth="8rem"
            className="rounded-none! border-0!"
          />
          <span
            key={String(text.isNew)}
            className={cn(
              'price-tag money-num font-display absolute right-0 bottom-1 max-w-full py-1 pr-1.5 pl-3.5 text-sm leading-none font-extrabold text-[#122017]',
              text.isNew ? 'animate-bump bg-amber-300 motion-reduce:animate-none' : 'bg-white/90',
            )}
          >
            {text.tag}
          </span>
        </span>
        <span className="flex flex-1 flex-col gap-0.5 p-1.5 text-[0.8125rem] leading-tight font-semibold">
          <span className="break-words">{name(vegetable)}</span>
          {text.line && (
            <span
              className={cn(
                'money-num mt-auto text-xs font-semibold',
                text.isNew ? 'text-amber-300' : 'text-white/75',
              )}
            >
              {text.line}
            </span>
          )}
        </span>
      </button>
    </li>
  )
}
