import type { KeyboardEventHandler, ReactNode, Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronDown, Search, X, type LucideIcon } from 'lucide-react'
import { getCategoryTheme } from '@/lib/categoryTheme'
import { translateCategory } from '@/lib/i18nFormatters'
import { cn } from '@/lib/utils'

interface SearchBoxProps {
  value: string
  onChange: (value: string) => void
  /** Says what can be searched; also read out as the name of the box. */
  placeholder: string
  inputRef?: Ref<HTMLInputElement>
  onKeyDown?: KeyboardEventHandler<HTMLInputElement>
  /** Key that jumps to this box, shown inside it while it is empty (only where there is a keyboard). */
  shortcut?: string
  className?: string
}

/** The search box of every list page. */
export function SearchBox({
  value,
  onChange,
  placeholder,
  inputRef,
  onKeyDown,
  shortcut,
  className,
}: SearchBoxProps) {
  const { t } = useTranslation()
  return (
    <div className={cn('relative min-w-40 xl:max-w-md xl:min-w-60 xl:flex-1', className)}>
      <Search
        className="text-muted-foreground pointer-events-none absolute top-1/2 left-4 size-4.5 -translate-y-1/2"
        aria-hidden
      />
      <input
        ref={inputRef}
        type="search"
        autoComplete="off"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        aria-label={placeholder}
        className="border-input bg-card placeholder:text-muted-foreground hover:border-primary/40 focus-visible:border-primary focus-visible:ring-ring/20 h-11 w-full rounded-full border pr-11 pl-11 text-base transition-[border-color,box-shadow] focus-visible:ring-4 focus-visible:outline-none sm:text-sm [&::-webkit-search-cancel-button]:hidden"
      />
      {!value && shortcut && (
        <kbd
          aria-hidden
          className="border-border bg-surface-subtle text-muted-foreground pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 rounded border px-1.5 text-xs leading-5 pointer-coarse:hidden"
        >
          {shortcut}
        </kbd>
      )}
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label={t('common.clear')}
          className="text-muted-foreground hover:text-foreground absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-full"
        >
          <X className="size-4" aria-hidden />
        </button>
      )}
    </div>
  )
}

export interface FilterOption<T extends string> {
  value: T
  label: string
  /** Shown in brackets after the label. */
  count?: number
  /** Background class of a small colour dot before the label. */
  dot?: string
  /** Something waits here: the filter stands out while it is off. */
  isWaiting?: boolean
  testId?: string
}

interface FilterProps<T extends string> {
  value: T
  onChange: (value: T) => void
  options: FilterOption<T>[]
  /** Names the group for screen readers, for example "Category". */
  label: string
  className?: string
}

const CHIP =
  'inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold whitespace-nowrap transition-colors pointer-coarse:min-h-11 pointer-coarse:px-3.5'
const CHIP_ON =
  'bg-primary text-primary-foreground border-primary shadow-[0_6px_14px_-8px_var(--primary)]'
const CHIP_WAITING =
  'border-turmeric bg-turmeric-light text-turmeric-foreground hover:border-turmeric-foreground/50'
const CHIP_OFF = 'border-border bg-card text-foreground hover:border-primary/40 hover:bg-secondary'

/** One-tap filters in a single line; on a narrow screen the line slides sideways. */
export function FilterChips<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
}: FilterProps<T>) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        'no-scrollbar -m-0.5 flex min-w-0 items-center gap-1.5 overflow-x-auto p-0.5',
        className,
      )}
    >
      {options.map((option) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            data-testid={option.testId}
            onClick={() => onChange(option.value)}
            className={cn(CHIP, active ? CHIP_ON : option.isWaiting ? CHIP_WAITING : CHIP_OFF)}
          >
            {option.dot && (
              <span
                aria-hidden
                className={cn('size-2 rounded-full', active ? 'bg-primary-foreground' : option.dot)}
              />
            )}
            {option.label}
            {option.count !== undefined && ` (${option.count})`}
          </button>
        )
      })}
    </div>
  )
}

/** One filter that is on or off, such as "in stock only". */
export function FilterToggle({
  pressed,
  onChange,
  icon: Icon,
  children,
}: {
  pressed: boolean
  onChange: (pressed: boolean) => void
  icon: LucideIcon
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={() => onChange(!pressed)}
      className={cn(CHIP, pressed ? CHIP_ON : CHIP_OFF)}
    >
      <Icon className={cn('size-3.5', !pressed && 'text-muted-foreground')} aria-hidden />
      {children}
    </button>
  )
}

/** A drop-down filter or sort order, for choices that do not need to be one tap away. */
export function FilterSelect<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
}: FilterProps<T>) {
  return (
    <div className={cn('relative shrink-0', className)}>
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value as T)}
        className="border-input bg-card hover:border-primary/40 focus-visible:border-primary focus-visible:ring-ring/20 h-11 w-full cursor-pointer appearance-none rounded-full border pr-9 pl-4 text-base font-medium transition-colors focus-visible:ring-4 focus-visible:outline-none sm:text-sm"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown
        className="text-muted-foreground pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2"
        aria-hidden
      />
    </div>
  )
}

/** Category filter with the shop's category colours. 'ALL' means no filter. */
export function CategoryChips({
  categories,
  value,
  onChange,
  allLabel,
  className,
}: {
  /** Category names as the server sends them, without 'ALL'. */
  categories: string[]
  /** Text of the first chip, when "All categories" is too long. */
  allLabel?: string
  value: string
  onChange: (category: string) => void
  className?: string
}) {
  const { t } = useTranslation()
  return (
    <FilterChips
      label={t('shop.categories')}
      value={value}
      onChange={onChange}
      className={className}
      options={[
        { value: 'ALL', label: allLabel ?? t('staff.stock.allCategories') },
        ...categories.map((category) => ({
          value: category,
          label: translateCategory(category, t),
          dot: getCategoryTheme(category).barClass,
        })),
      ]}
    />
  )
}
