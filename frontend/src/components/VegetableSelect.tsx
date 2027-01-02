import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, ChevronDown, Search } from 'lucide-react'
import { Picker } from '@/components/Picker'
import { VegetableImage } from '@/components/VegetableImage'
import { useVegetableName } from '@/hooks/useVegetableName'
import { cn } from '@/lib/utils'
import { matchesVegetableSearch } from '@/utils/vegetable-search'

export interface VegetableChoice {
  id: string | number
  nameEn: string
  nameMr?: string | null
  nameHi?: string | null
  imageUrl?: string | null
  category?: string | null
}

interface VegetableSelectProps<T extends VegetableChoice> {
  vegetables: T[]
  /** The id of the chosen vegetable; empty, 0 or null when none is chosen yet. */
  value: string | number | null | undefined
  onChange: (id: string) => void
  /** What this box is for, for screen readers and as the heading on a phone. */
  label: string
  /** Stands in the box until something is chosen. */
  placeholder?: string
  /** A short word behind the name, such as the unit or the stock. */
  hint?: (vegetable: T) => string
  invalid?: boolean
  className?: string
}

/** Choose one vegetable: type a few letters in English, Marathi or Hindi, and see its photo. */
export function VegetableSelect<T extends VegetableChoice>({
  vegetables,
  value,
  onChange,
  label,
  placeholder,
  hint,
  invalid,
  className,
}: VegetableSelectProps<T>) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const listId = useId()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const list = useRef<HTMLUListElement>(null)

  const chosen = vegetables.find((v) => String(v.id) === String(value ?? ''))
  const found = useMemo(
    () =>
      open
        ? vegetables
            .filter((v) => matchesVegetableSearch(v, query))
            .sort((a, b) => Number(hasInName(b, query)) - Number(hasInName(a, query)))
        : [],
    [open, vegetables, query],
  )

  useEffect(() => {
    if (open) list.current?.children[active]?.scrollIntoView?.({ block: 'nearest' })
  }, [active, open])

  const changeOpen = (next: boolean) => {
    setOpen(next)
    setQuery('')
    setActive(next && chosen ? Math.max(0, vegetables.indexOf(chosen)) : 0)
  }
  const choose = (vegetable: T) => {
    onChange(String(vegetable.id))
    changeOpen(false)
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      setActive((now) => Math.min(Math.max(now + step, 0), Math.max(found.length - 1, 0)))
    } else if (event.key === 'Enter') {
      // Also without a hit: it must never send the form behind this box.
      event.preventDefault()
      if (found[active]) choose(found[active])
    }
  }

  return (
    <Picker
      title={label}
      open={open}
      onOpenChange={changeOpen}
      trigger={
        <button
          type="button"
          role="combobox"
          aria-label={chosen ? `${label}: ${name(chosen)}` : label}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-invalid={invalid || undefined}
          className={cn(
            'border-input bg-card hover:border-primary/40 focus-visible:border-primary focus-visible:ring-ring/20 flex min-h-11 w-full min-w-0 items-center gap-2 rounded-lg border py-1 pr-3 pl-1.5 text-left text-sm transition-[border-color,box-shadow] outline-none focus-visible:ring-4',
            invalid && 'border-destructive',
            className,
          )}
        >
          {chosen ? (
            <>
              <VegetableImage {...photoOf(chosen)} size="xs" className="!size-8 shrink-0" />
              <span className="min-w-0 flex-1 leading-tight">
                <span className="line-clamp-2 font-semibold break-words">{name(chosen)}</span>
                {hint && (
                  <span className="text-muted-foreground block text-xs">{hint(chosen)}</span>
                )}
              </span>
            </>
          ) : (
            <>
              <Search className="text-muted-foreground ml-1.5 size-4 shrink-0" aria-hidden />
              <span className="text-muted-foreground min-w-0 flex-1">{placeholder ?? label}</span>
            </>
          )}
          <ChevronDown className="text-muted-foreground size-4 shrink-0" aria-hidden />
        </button>
      }
    >
      <div className="relative shrink-0">
        <Search
          className="text-muted-foreground absolute top-1/2 left-3.5 size-4 -translate-y-1/2"
          aria-hidden
        />
        <input
          autoFocus
          type="search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setActive(0)
          }}
          onKeyDown={onKeyDown}
          placeholder={t('vegetableSelect.search')}
          aria-label={t('vegetableSelect.search')}
          aria-controls={listId}
          aria-activedescendant={found[active] ? `${listId}-${found[active].id}` : undefined}
          className="bg-muted placeholder:text-muted-foreground focus-visible:ring-ring/30 h-11 w-full rounded-full pr-4 pl-10 text-base outline-none focus-visible:ring-4 [&::-webkit-search-cancel-button]:hidden"
        />
      </div>
      <ul
        ref={list}
        id={listId}
        role="listbox"
        aria-label={label}
        className="max-h-[55dvh] min-h-0 overflow-y-auto overscroll-contain sm:max-h-72 sm:w-80 sm:max-w-full"
      >
        {found.map((vegetable, index) => (
          <li
            key={vegetable.id}
            id={`${listId}-${vegetable.id}`}
            role="option"
            aria-selected={vegetable === chosen}
            onClick={() => choose(vegetable)}
            onPointerMove={() => setActive(index)}
            className={cn(
              'flex min-h-12 cursor-pointer items-center gap-3 rounded-lg px-2 py-1 text-sm',
              index === active && 'bg-accent text-accent-foreground',
            )}
          >
            <VegetableImage {...photoOf(vegetable)} size="xs" className="shrink-0" />
            <span className="min-w-0 flex-1 font-semibold break-words">{name(vegetable)}</span>
            {hint && (
              <span className="text-muted-foreground shrink-0 text-xs">{hint(vegetable)}</span>
            )}
            {vegetable === chosen && <Check className="text-primary size-4 shrink-0" aria-hidden />}
          </li>
        ))}
      </ul>
      {found.length === 0 && (
        <p role="status" className="text-muted-foreground px-3 pb-3 text-center text-sm">
          {t('common.noResults')}
        </p>
      )}
    </Picker>
  )
}

/** What is really in a name comes before what only sounds like it. */
const hasInName = (vegetable: VegetableChoice, query: string) =>
  [vegetable.nameEn, vegetable.nameMr, vegetable.nameHi].some((text) =>
    text?.toLowerCase().includes(query.trim().toLowerCase()),
  )

/** Its name stands beside it, so the photo itself stays silent for screen readers. */
const photoOf = (vegetable: VegetableChoice) => ({
  nameEn: vegetable.nameEn,
  imageUrl: vegetable.imageUrl,
  category: vegetable.category,
  alt: '',
})
