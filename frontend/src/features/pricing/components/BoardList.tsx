import { useMemo, useState, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { Search } from 'lucide-react'
import { filterVegetablesBySearch } from '@/features/catalog/shopHelpers'
import type { PublicVegetable } from '@/features/catalog/types'
import { translateCategory } from '@/lib/i18nFormatters'
import { cn } from '@/lib/utils'
import { boardColour, groupForBoard } from '../priceBoard'
import { BoardItem } from './BoardItem'

/** Every rate in one list that scrolls, with a search box: for a phone, or to look something up on a PC. */
export function BoardList({
  items,
  trending,
}: {
  items: PublicVegetable[]
  trending: ReadonlySet<number>
}) {
  const { t } = useTranslation()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<string | null>(null)
  const all = useMemo(() => groupForBoard(items), [items])
  const shown = useMemo(
    () =>
      groupForBoard(filterVegetablesBySearch(items, search)).filter(
        ([name]) => category === null || name === category,
      ),
    [items, search, category],
  )

  const chip = (label: string, value: string | null, count: number) => (
    <button
      key={label}
      type="button"
      aria-pressed={category === value}
      onClick={() => setCategory(value)}
      className={cn(
        'touch-target inline-flex shrink-0 items-center gap-2 rounded-full border border-white/25 px-3.5 text-sm font-semibold transition-colors hover:bg-white/15',
        category === value && 'border-amber-300 bg-amber-300 text-[#122017] hover:bg-amber-300',
      )}
    >
      {value && <span aria-hidden className={`size-2.5 rounded-full ${boardColour(value)}`} />}
      {label}
      <span className="tabular-nums opacity-75">{count}</span>
    </button>
  )

  return (
    <div className="space-y-5" style={{ '--u': '0.0385rem' } as CSSProperties}>
      <div className="sticky top-0 z-10 -mx-4 flex flex-col gap-2.5 bg-[#122017]/95 px-4 py-3 backdrop-blur sm:-mx-8 sm:flex-row sm:items-center sm:px-8">
        <div className="relative shrink-0 sm:w-56 lg:w-80">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-white/70"
            aria-hidden
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('shop.search')}
            aria-label={t('shop.search')}
            className="h-11 w-full rounded-lg border border-white/25 bg-white/10 pr-3 pl-9 text-base text-white placeholder:text-white/65 focus-visible:border-amber-300 focus-visible:ring-3 focus-visible:ring-amber-300/30 focus-visible:outline-none"
          />
        </div>
        <div className="no-scrollbar -mx-4 flex min-w-0 gap-2 overflow-x-auto px-4 sm:-mr-8 sm:ml-0 sm:flex-1 sm:pr-8 sm:pl-0">
          {chip(
            t('common.all'),
            null,
            all.reduce((sum, [, list]) => sum + list.length, 0),
          )}
          {all.map(([name, list]) => chip(translateCategory(name, t), name, list.length))}
        </div>
      </div>

      {shown.length === 0 && (
        <p className="py-12 text-center text-lg text-white/80">
          {t('staff.pricing.boardNotFound')}
        </p>
      )}
      {shown.map(([name, list]) => (
        <section key={name} className="space-y-3">
          <h2 className="font-display flex items-center gap-2.5 text-xl font-extrabold text-amber-300">
            <span aria-hidden className={`size-3 rounded-full ${boardColour(name)}`} />
            {translateCategory(name, t)}
          </h2>
          <ul className="grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {list.map((veg, i) => (
              <BoardItem
                key={veg.id}
                veg={veg}
                trending={trending.has(veg.id)}
                order={Math.min(i, 12)}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
