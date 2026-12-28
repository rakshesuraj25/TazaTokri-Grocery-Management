import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowRight, Check, Delete, Undo2 } from 'lucide-react'
import { VegetableImage } from '@/components/VegetableImage'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import type { StaffCatalogItem } from '@/features/catalog/types'
import { useVegetableName } from '@/hooks/useVegetableName'
import { dec } from '@/lib/money'
import { cn } from '@/lib/utils'

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0'] as const

export interface PadChip {
  label: ReactNode
  /** Puts in this number, or changes the number that is there by so much. */
  value?: string
  by?: number
  /** On a line of its own, for a longer text. */
  isWide?: boolean
}

export interface PadField {
  key: string
  label: string
  value: string
  /** Shown in grey until something is typed; the plus and minus chips start from it. */
  now?: string
  before?: string
  after?: string
  places: number
  chips: PadChip[]
}

interface NumberPadProps {
  /** Null: closed. */
  vegetable: StaffCatalogItem | null
  fields: PadField[]
  /** What helps to decide: what it cost, what is suggested. */
  facts: ReactNode
  onChange: (key: string, value: string) => void
  /** Takes the vegetable off the list. Null when nothing is filled in. */
  onRemove: (() => void) | null
  /** Null at the last vegetable. */
  onNext: (() => void) | null
  nextName?: string
  onClose: () => void
}

/** Big number keys for one vegetable. "Next" goes on to the one beside it, so a whole board takes one hand. */
export function NumberPad({
  vegetable,
  fields,
  facts,
  onChange,
  onRemove,
  onNext,
  nextName,
  onClose,
}: NumberPadProps) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const [at, setAt] = useState(0)
  /** The first key replaces the number that is there, as on a calculator. */
  const [isFresh, setIsFresh] = useState(true)
  const id = vegetable?.id

  useEffect(() => {
    setAt(0)
    setIsFresh(true)
  }, [id])

  const field = fields[Math.min(at, fields.length - 1)] as PadField | undefined
  const { key: fieldKey, value = '', places = 2 } = field ?? {}

  const type = useCallback(
    (key: string) => {
      if (!fieldKey) return
      const start = isFresh ? '' : value
      if (key === '.' && start.includes('.')) return
      const next =
        start === '0' && key !== '.' ? key : `${start === '' && key === '.' ? '0' : start}${key}`
      const [whole, decimals = ''] = next.split('.')
      if (whole.length > 5 || decimals.length > places) return
      setIsFresh(false)
      onChange(fieldKey, next)
    },
    [fieldKey, isFresh, value, places, onChange],
  )
  const back = useCallback(() => {
    if (!fieldKey) return
    setIsFresh(false)
    onChange(fieldKey, value.slice(0, -1))
  }, [fieldKey, value, onChange])
  const goOn = useCallback(() => {
    if (at < fields.length - 1) {
      setAt(at + 1)
      setIsFresh(true)
    } else if (onNext) onNext()
    else onClose()
  }, [at, fields.length, onNext, onClose])

  // On a PC the keyboard works too: numbers, Enter for the next one.
  useEffect(() => {
    if (id === undefined) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return
      if (/^[0-9.]$/.test(event.key)) type(event.key)
      else if (event.key === 'Backspace') back()
      else if (event.key === 'Enter') goOn()
      else return
      event.preventDefault()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [id, type, back, goOn])

  const press = (chip: PadChip) => {
    if (!field) return
    setIsFresh(true)
    if (chip.value !== undefined) return onChange(field.key, chip.value)
    const next = dec(field.value || field.now || 0).plus(chip.by ?? 0)
    if (next.gt(0)) onChange(field.key, next.toDecimalPlaces(field.places).toString())
  }

  return (
    <Sheet open={vegetable !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="bottom"
        data-testid="number-pad"
        className="gap-3 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:inset-x-auto sm:bottom-6 sm:left-1/2 sm:w-96 sm:-translate-x-1/2 sm:rounded-2xl sm:border sm:[--from-y:2rem]"
      >
        {vegetable && field && (
          <>
            <div className="flex items-center gap-3 pr-10">
              <VegetableImage
                nameEn={vegetable.nameEn}
                imageUrl={vegetable.imageUrl}
                category={vegetable.category}
                alt=""
                size="sm"
              />
              <div className="min-w-0">
                <SheetTitle className="leading-tight break-words">{name(vegetable)}</SheetTitle>
                <SheetDescription asChild>
                  <div className="text-muted-foreground text-sm leading-snug">{facts}</div>
                </SheetDescription>
              </div>
            </div>

            <div className={cn('grid gap-2', fields.length > 1 && 'grid-cols-2')}>
              {fields.map((one, i) => (
                <button
                  key={one.key}
                  type="button"
                  aria-pressed={i === at}
                  onClick={() => {
                    setAt(i)
                    setIsFresh(true)
                  }}
                  data-testid={`pad-${one.key}`}
                  className={cn(
                    'min-w-0 rounded-xl border-2 px-3 py-2 text-left transition-colors',
                    i === at ? 'border-primary bg-sage/50' : 'border-border bg-surface-subtle',
                  )}
                >
                  <span className="text-muted-foreground block text-xs font-semibold">
                    {one.label}
                  </span>
                  <span
                    className={cn(
                      'money-num font-display block text-2xl leading-tight font-extrabold break-words',
                      !one.value && 'text-muted-foreground/70',
                    )}
                  >
                    {one.before}
                    {one.value || one.now || '0'}
                    <span className="text-muted-foreground text-sm font-semibold">{one.after}</span>
                  </span>
                </button>
              ))}
            </div>

            {field.chips.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {field.chips.map((chip, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => press(chip)}
                    className={cn(
                      'border-border bg-card hover:border-primary/50 hover:bg-secondary money-num inline-flex min-h-11 min-w-11 flex-1 items-center justify-center gap-1.5 rounded-lg border px-2 text-sm font-bold',
                      chip.isWide && 'text-primary basis-full',
                    )}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-3 gap-1.5">
              {KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => type(key)}
                  className="bg-secondary/70 hover:bg-secondary font-display active:bg-primary/20 tall:h-12 h-11 rounded-lg text-xl font-bold"
                >
                  {key}
                </button>
              ))}
              <button
                type="button"
                onClick={back}
                aria-label={t('quickEntry.erase')}
                className="bg-secondary/70 hover:bg-secondary active:bg-primary/20 tall:h-12 flex h-11 items-center justify-center rounded-lg"
              >
                <Delete className="size-5" aria-hidden />
              </button>
            </div>

            <div className="flex gap-2">
              {onRemove && (
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-12 shrink-0"
                  onClick={onRemove}
                  aria-label={t('quickEntry.leaveAsItIs')}
                  title={t('quickEntry.leaveAsItIs')}
                >
                  <Undo2 aria-hidden />
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="lg"
                className="flex-1 px-2"
                onClick={onClose}
              >
                <Check aria-hidden />
                {t('quickEntry.done')}
              </Button>
              {(onNext || at < fields.length - 1) && (
                <Button
                  type="button"
                  size="lg"
                  className="min-w-0 flex-[1.6] px-3"
                  onClick={goOn}
                  data-testid="pad-next"
                >
                  <span className="min-w-0 truncate">
                    {at < fields.length - 1 ? fields[at + 1].label : nextName}
                  </span>
                  <ArrowRight aria-hidden />
                </Button>
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
