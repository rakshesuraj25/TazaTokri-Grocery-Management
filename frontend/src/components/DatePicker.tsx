import { useRef, useState, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { Picker } from '@/components/Picker'
import { Button } from '@/components/ui/button'
import {
  addDaysIST,
  addMonths,
  fmtDate,
  fmtMonth,
  monthDays,
  todayIST,
  weekdayNames,
} from '@/lib/dates'
import { cn } from '@/lib/utils'

const KEY_STEPS: Record<string, number> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -7,
  ArrowDown: 7,
}

interface Limits {
  /** First and last day that can be chosen (YYYY-MM-DD). */
  min?: string
  max?: string
}

/** One month, with the names of the days in the chosen language. */
function Calendar({
  from,
  to,
  onPick,
  min,
  max,
}: Limits & {
  from: string
  /** The last day of a period; the same as `from` for a single day. */
  to: string
  onPick: (day: string) => void
}) {
  const { t } = useTranslation()
  const today = todayIST()
  const [focused, setFocused] = useState(to || (max && max < today ? max : today))
  const grid = useRef<HTMLDivElement>(null)
  const month = focused.slice(0, 7)
  const isOut = (day: string) => Boolean((min && day < min) || (max && day > max))

  const goToMonth = (next: string) => {
    const first = `${next}-01`
    setFocused(max && first > max ? max : first)
  }
  const onKeyDown = (event: KeyboardEvent) => {
    const step = KEY_STEPS[event.key]
    if (!step) return
    event.preventDefault()
    const next = addDaysIST(focused, step)
    if (isOut(next)) return
    setFocused(next)
    requestAnimationFrame(() =>
      grid.current?.querySelector<HTMLElement>(`[data-day="${next}"]`)?.focus(),
    )
  }

  const arrow = (step: 1 | -1) => {
    const next = addMonths(month, step)
    const isPossible = step < 0 ? !min || next >= min.slice(0, 7) : !max || next <= max.slice(0, 7)
    const Icon = step < 0 ? ChevronLeft : ChevronRight
    return (
      <Button
        type="button"
        variant="ghost"
        size="icon"
        disabled={!isPossible}
        onClick={() => goToMonth(next)}
        aria-label={t(step < 0 ? 'calendar.previousMonth' : 'calendar.nextMonth')}
      >
        <Icon aria-hidden />
      </Button>
    )
  }

  return (
    <div className="mx-auto w-full max-w-sm sm:w-76">
      <div className="flex items-center justify-between">
        {arrow(-1)}
        <p className="font-display text-lg font-bold" aria-live="polite">
          {fmtMonth(month)}
        </p>
        {arrow(1)}
      </div>
      <div aria-hidden className="text-muted-foreground grid grid-cols-7 text-center text-xs">
        {weekdayNames().map((day) => (
          <span key={day} className="py-1.5 font-semibold">
            {day}
          </span>
        ))}
      </div>
      <div ref={grid} role="group" aria-label={fmtMonth(month)} onKeyDown={onKeyDown}>
        <div className="grid grid-cols-7 gap-y-0.5">
          {monthDays(month).map((day, index) =>
            day === null ? (
              <span key={`empty-${index}`} />
            ) : (
              <button
                key={day}
                type="button"
                data-day={day}
                disabled={isOut(day)}
                tabIndex={day === focused ? 0 : -1}
                aria-label={fmtDate(day)}
                aria-pressed={day === from || day === to}
                aria-current={day === today ? 'date' : undefined}
                onClick={() => onPick(day)}
                className={cn(
                  'money-num focus-visible:ring-ring flex h-11 items-center justify-center text-sm font-semibold transition-colors outline-none focus-visible:ring-2 disabled:opacity-35 sm:h-10',
                  day > from && day < to
                    ? 'bg-accent text-accent-foreground'
                    : 'hover:bg-accent rounded-full',
                  day === today && 'text-primary underline decoration-2 underline-offset-4',
                  (day === from || day === to) &&
                    'bg-primary text-primary-foreground hover:bg-primary rounded-full',
                )}
              >
                {Number(day.slice(8))}
              </button>
            ),
          )}
        </div>
      </div>
    </div>
  )
}

const BOX =
  'border-input bg-card hover:border-primary/40 focus-visible:border-primary focus-visible:ring-ring/20 inline-flex h-11 min-w-0 items-center gap-2 border px-3.5 text-left text-sm font-semibold whitespace-nowrap transition-[border-color,box-shadow] outline-none focus-visible:ring-4'

/** One day. Shown in the chosen language, with a big calendar behind it. */
export function DatePicker({
  id,
  value,
  onChange,
  label,
  min,
  max,
  withSteps = false,
  onClear,
  className,
}: Limits & {
  id?: string
  /** YYYY-MM-DD, or empty. */
  value: string
  onChange: (day: string) => void
  /** What this day is, for screen readers and as the heading on a phone. */
  label: string
  /** Arrows for the day before and the day after. */
  withSteps?: boolean
  /** Shows "Clear" in the calendar. */
  onClear?: () => void
  className?: string
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const today = todayIST()
  const pick = (day: string) => {
    onChange(day)
    setOpen(false)
  }
  const step = (days: 1 | -1) => {
    const next = value && addDaysIST(value, days)
    const Icon = days < 0 ? ChevronLeft : ChevronRight
    return (
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="shrink-0"
        disabled={!next || Boolean((min && next < min) || (max && next > max))}
        onClick={() => onChange(next)}
        aria-label={t(days < 0 ? 'calendar.previousDay' : 'calendar.nextDay')}
      >
        <Icon aria-hidden />
      </Button>
    )
  }

  const box = (
    <Picker
      title={label}
      open={open}
      onOpenChange={setOpen}
      trigger={
        <button
          id={id}
          type="button"
          aria-label={value ? `${label}: ${fmtDate(value)}` : label}
          className={cn(BOX, withSteps ? 'rounded-full' : 'rounded-lg', className)}
        >
          <CalendarDays className="text-primary size-4 shrink-0" aria-hidden />
          {value ? (
            fmtDate(value)
          ) : (
            <span className="text-muted-foreground truncate">{t('calendar.choose')}</span>
          )}
        </button>
      }
    >
      <Calendar from={value} to={value} onPick={pick} min={min} max={max} />
      <div className="flex justify-center gap-2">
        {(!min || today >= min) && (!max || today <= max) && (
          <Button type="button" variant="secondary" size="sm" onClick={() => pick(today)}>
            {t('common.today')}
          </Button>
        )}
        {onClear && value && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              onClear()
              setOpen(false)
            }}
          >
            {t('calendar.clear')}
          </Button>
        )}
      </div>
    </Picker>
  )
  if (!withSteps) return box
  return (
    <div className="flex items-center gap-1.5">
      {step(-1)}
      {box}
      {step(1)}
    </div>
  )
}

/** A period: the first day and the last day, chosen in one calendar. */
export function DateRangePicker({
  from,
  to,
  onChange,
  label,
  min,
  max,
  onClear,
  className,
}: Limits & {
  from: string
  to: string
  onChange: (from: string, to: string) => void
  label: string
  onClear?: () => void
  className?: string
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  /** The first day, while the last one is still to be chosen. */
  const [start, setStart] = useState<string | null>(null)

  const changeOpen = (next: boolean) => {
    setOpen(next)
    setStart(null)
  }
  const pick = (day: string) => {
    if (start === null) return setStart(day)
    onChange(...((day < start ? [day, start] : [start, day]) as [string, string]))
    changeOpen(false)
  }
  const text = from || to ? `${from ? fmtDate(from) : '…'} – ${to ? fmtDate(to) : '…'}` : ''

  return (
    <Picker
      title={label}
      open={open}
      onOpenChange={changeOpen}
      trigger={
        <button
          type="button"
          aria-label={text ? `${label}: ${text}` : label}
          className={cn(BOX, 'shrink-0 rounded-full', className)}
        >
          <CalendarDays className="text-primary size-4 shrink-0" aria-hidden />
          {text || <span className="text-muted-foreground">{t('calendar.chooseDays')}</span>}
        </button>
      }
    >
      <p role="status" className="text-center text-sm font-medium">
        {t(start === null ? 'calendar.first' : 'calendar.last')}
      </p>
      <Calendar from={start ?? from} to={start ?? to} onPick={pick} min={min} max={max} />
      {onClear && text && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="self-center"
          onClick={() => {
            onClear()
            changeOpen(false)
          }}
        >
          {t('calendar.clear')}
        </Button>
      )}
    </Picker>
  )
}
