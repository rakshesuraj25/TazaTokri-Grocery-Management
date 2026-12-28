import { useId, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { CookingPot, Flame, Minus, Plus, Users, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { MOST_PEOPLE, PORTIONS, SPICES, usePeople, type Portion } from '../people'

const ROUND_BUTTON =
  'border-primary text-primary hover:bg-primary/10 inline-flex size-11 shrink-0 items-center justify-center rounded-full border transition-colors disabled:cursor-not-allowed disabled:opacity-40'

/**
 * For whom somebody cooks: how many people, how hungry they are, and how they like it. Every dish and the Chef's
 * recipe follow at once, and this phone remembers it.
 */
export function KitchenChoice({
  canBePlain,
  withSpice = false,
  withHurry = false,
}: {
  /** The dish can do without onion and garlic. */
  canBePlain: boolean
  withSpice?: boolean
  withHurry?: boolean
}) {
  const { t } = useTranslation()
  const kitchen = usePeople()
  const { people } = kitchen
  return (
    <div className="bg-muted/60 border-border space-y-2.5 rounded-2xl border p-3">
      <Row icon={Users} label={t('dishes.people')}>
        <button
          type="button"
          className={ROUND_BUTTON}
          disabled={people <= 1}
          onClick={() => kitchen.setPeople(people - 1)}
          aria-label={t('common.decrease')}
        >
          <Minus className="size-4" aria-hidden />
        </button>
        <output className="money-num min-w-7 text-center text-lg font-bold">{people}</output>
        <button
          type="button"
          className={ROUND_BUTTON}
          disabled={people >= MOST_PEOPLE}
          onClick={() => kitchen.setPeople(people + 1)}
          aria-label={t('common.increase')}
        >
          <Plus className="size-4" aria-hidden />
        </button>
      </Row>

      <Row icon={CookingPot} label={t('dishes.howMuch')}>
        <OneOf
          value={kitchen.portion}
          options={Object.keys(PORTIONS) as Portion[]}
          label={(portion) => t(`dishes.portion.${portion}`)}
          onChange={kitchen.setPortion}
        />
      </Row>

      {withSpice && (
        <Row icon={Flame} label={t('chef.howSpicy')}>
          <OneOf
            value={kitchen.spice}
            options={SPICES}
            label={(spice) => t(`chef.spice.${spice}`)}
            onChange={(spice) => kitchen.setTaste({ spice })}
          />
        </Row>
      )}

      {(canBePlain || withHurry) && (
        <div className="flex flex-wrap gap-2">
          {canBePlain && (
            <Wish isOn={kitchen.plain} onChange={(plain) => kitchen.setTaste({ plain })}>
              {t('dishes.plain')}
            </Wish>
          )}
          {withHurry && (
            <Wish isOn={kitchen.quick} onChange={(quick) => kitchen.setTaste({ quick })}>
              {t('chef.quick')}
            </Wish>
          )}
        </div>
      )}
    </div>
  )
}

function Row({
  icon: Icon,
  label,
  children,
}: {
  icon: LucideIcon
  label: string
  children: ReactNode
}) {
  const id = useId()
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
      <span id={id} className="flex items-center gap-2 text-sm font-semibold">
        <Icon className="text-primary size-4.5 shrink-0" aria-hidden />
        {label}
      </span>
      <div role="group" aria-labelledby={id} className="ml-auto flex items-center gap-2">
        {children}
      </div>
    </div>
  )
}

function OneOf<T extends string>({
  value,
  options,
  label,
  onChange,
}: {
  value: T
  options: readonly T[]
  label: (option: T) => string
  onChange: (option: T) => void
}) {
  return (
    <span className="bg-card border-border flex rounded-full border p-0.5">
      {options.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === value}
          onClick={() => onChange(option)}
          className={cn(
            'min-h-11 rounded-full px-3 text-sm font-semibold transition-colors',
            option === value
              ? 'bg-primary text-primary-foreground shadow-xs'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {label(option)}
        </button>
      ))}
    </span>
  )
}

function Wish({
  isOn,
  onChange,
  children,
}: {
  isOn: boolean
  onChange: (isOn: boolean) => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={isOn}
      onClick={() => onChange(!isOn)}
      className={cn(
        'min-h-11 rounded-full border px-4 text-sm font-semibold transition-colors',
        isOn
          ? 'bg-primary text-primary-foreground border-primary'
          : 'bg-card border-border hover:border-primary/50',
      )}
    >
      {children}
    </button>
  )
}
