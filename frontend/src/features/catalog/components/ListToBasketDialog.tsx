import { useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { AlertTriangle, HelpCircle, X } from 'lucide-react'
import { SELECT_CLASS, TEXTAREA_CLASS } from '@/components/formStyles'
import { Stepper } from '@/components/Stepper'
import { VegetableImage } from '@/components/VegetableImage'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useCartStore } from '@/features/cart/store'
import { useVegetableName } from '@/hooks/useVegetableName'
import { dec, formatPrice, sumMoney } from '@/lib/money'
import { translatePackLabel } from '@/lib/i18nFormatters'
import { cn } from '@/lib/utils'
import { withLines } from '../listBoard'
import {
  LIST_MAX_CHARS,
  LIST_MAX_COUNT,
  planList,
  useReadShoppingList,
  withVegetable,
  type ListLineDto,
  type PlannedLine,
} from '../listToBasket'
import type { PublicVegetable } from '../types'
import { ListBoard } from './ListBoard'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  catalog: PublicVegetable[]
  /** Phase 5.10: lines the assistant already read; the dialog opens straight on the check step. */
  initialLines?: ListLineDto[] | null
}

type ReadyLine = Extract<PlannedLine, { kind: 'ok' }>

/** What the customer changed on the check step, by line number. */
interface Changes {
  vegetable: Record<number, number>
  count: Record<number, number>
  removed: number[]
}
const NO_CHANGES: Changes = { vegetable: {}, count: {}, removed: [] }

/** The most packs of this size that are in stock. */
function mostPacks(line: ReadyLine): number {
  const stock = line.veg.availableStock
  if (stock === null || stock === undefined) return LIST_MAX_COUNT
  const fits = dec(stock).div(dec(line.option.quantityInBaseUnit)).floor().toNumber()
  return Math.max(1, Math.min(LIST_MAX_COUNT, fits))
}

/**
 * Phase 4.4: the customer writes or pastes their list, or taps it together on the board with today's rates, and sees
 * it as vegetables with photos and prices. A word we could not read gets suggestions to tap. Nothing goes in the cart
 * before they press the button. Rules only — no AI.
 */
export function ListToBasketDialog({ open, onOpenChange, catalog, initialLines }: Props) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const addItem = useCartStore((s) => s.addItem)
  const read = useReadShoppingList()
  const [text, setText] = useState('')
  const [cursor, setCursor] = useState(0)
  const textBox = useRef<HTMLTextAreaElement>(null)
  const [readLines, setReadLines] = useState<ListLineDto[] | null>(null)
  const [editingAssistantList, setEditingAssistantList] = useState(false)
  const [changes, setChanges] = useState<Changes>(NO_CHANGES)

  const fromAssistant = initialLines && initialLines.length > 0 ? initialLines : null
  const lines = readLines ?? (editingAssistantList ? null : fromAssistant)

  const byId = useMemo(() => new Map(catalog.map((v) => [v.id, v])), [catalog])
  const choices = useMemo(
    () =>
      catalog
        .filter((v) => v.inStock && v.pricePerUnit != null)
        .sort((a, b) => name(a).localeCompare(name(b))),
    [catalog, name],
  )
  const planned = useMemo(() => {
    if (!lines) return null
    const final = lines.map((line, i) => {
      const veg = byId.get(changes.vegetable[i])
      return veg ? withVegetable(line, veg) : line
    })
    return planList(final, catalog).map((line, index) => ({ line, index }))
  }, [lines, changes.vegetable, byId, catalog])

  const shown = (planned ?? []).filter(({ index }) => !changes.removed.includes(index))
  const ready = shown.flatMap(({ line, index }) => {
    if (line.kind !== 'ok') return []
    const count = Math.min(changes.count[index] ?? line.count, mostPacks(line))
    return [
      {
        line,
        index,
        count,
        total: dec(line.option.price ?? 0)
          .mul(count)
          .toFixed(2),
      },
    ]
  })
  const unclear = shown.filter(({ line }) => line.kind === 'unmatched')
  const cannot = shown.filter(({ line }) => line.kind === 'outOfStock' || line.kind === 'notSold')
  const total = sumMoney(ready.map((r) => r.total))

  const close = (next: boolean) => {
    if (!next) {
      setReadLines(null)
      setChanges(NO_CHANGES)
      setEditingAssistantList(false)
      read.reset()
    }
    onOpenChange(next)
  }

  /** Puts a new text in the box, with the cursor at its end. */
  const write = (next: string) => {
    setText(next)
    setCursor(next.length)
    requestAnimationFrame(() => {
      if (textBox.current) textBox.current.scrollTop = textBox.current.scrollHeight
    })
  }

  const handleRead = () => {
    read.mutate(text, {
      onSuccess: (res) => {
        setChanges(NO_CHANGES)
        setReadLines(res.lines)
      },
    })
  }

  const pick = (index: number, vegetableId: number) =>
    setChanges((c) => ({ ...c, vegetable: { ...c.vegetable, [index]: vegetableId } }))
  const setCount = (index: number, count: number) =>
    setChanges((c) => ({ ...c, count: { ...c.count, [index]: count } }))
  const remove = (index: number) => setChanges((c) => ({ ...c, removed: [...c.removed, index] }))

  const handleAdd = () => {
    for (const { line: p, count } of ready) {
      addItem({
        vegetableId: String(p.veg.id),
        unitId: String(p.option.unitId),
        count,
        nameEn: p.veg.nameEn,
        nameMr: p.veg.nameMr ?? undefined,
        nameHi: p.veg.nameHi ?? undefined,
        unitLabel: p.option.label,
        pricePerUnit: String(p.option.price),
        quantityInBaseUnit: String(p.option.quantityInBaseUnit),
        availableStock:
          p.veg.availableStock !== undefined && p.veg.availableStock !== null
            ? String(p.veg.availableStock)
            : undefined,
      })
    }
    toast.success(t('shopList.added', { count: ready.length }))
    write('')
    close(false)
    window.dispatchEvent(new Event('tazatokri:open-cart'))
  }

  const photo = (veg: PublicVegetable, size: 'xs' | 'sm') => (
    <VegetableImage
      nameEn={veg.nameEn}
      imageUrl={veg.imageUrl}
      category={veg.category}
      alt=""
      size={size}
    />
  )

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent
        className={
          planned
            ? 'sm:max-w-xl'
            : 'flex h-[90dvh] flex-col sm:max-w-xl md:h-[min(90dvh,44rem)] md:max-w-4xl'
        }
        data-testid="list-dialog"
        onOpenAutoFocus={(e) => {
          // On a phone the keyboard would jump up and cover the board.
          if (!window.matchMedia?.('(pointer: coarse)').matches) return
          e.preventDefault()
          if (e.currentTarget instanceof HTMLElement) e.currentTarget.focus()
        }}
      >
        <DialogHeader>
          <DialogTitle>{t('shopList.title')}</DialogTitle>
          <DialogDescription>
            {planned ? t('shopList.reviewHint') : t('shopList.hint')}
          </DialogDescription>
        </DialogHeader>

        {!planned ? (
          <div className="flex flex-1 flex-col gap-3 md:grid md:min-h-0 md:grid-cols-[2fr_3fr] md:grid-rows-[minmax(0,1fr)_auto] md:gap-x-4">
            <label htmlFor="shop-list-text" className="sr-only">
              {t('shopList.title')}
            </label>
            <textarea
              id="shop-list-text"
              ref={textBox}
              data-testid="list-text"
              className={cn(TEXTAREA_CLASS, 'shrink-0 resize-none')}
              rows={4}
              maxLength={LIST_MAX_CHARS}
              placeholder={t('shopList.placeholder')}
              value={text}
              onChange={(e) => {
                setText(e.target.value)
                setCursor(e.target.selectionStart)
              }}
              onSelect={(e) => setCursor(e.currentTarget.selectionStart)}
            />
            <ListBoard
              choices={choices}
              text={text}
              cursor={cursor}
              onWrite={write}
              className="min-h-56 flex-1 basis-56 md:row-span-2 md:min-h-0"
            />
            <div className="space-y-1">
              {read.isError && (
                <p role="alert" className="text-tomato text-sm font-medium">
                  {t('shopList.readFailed')}
                </p>
              )}
              <p className="text-muted-foreground text-xs">{t('shopList.privacy')}</p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {shown.length === 0 && <p className="text-sm">{t('shopList.nothingFound')}</p>}

            {unclear.length > 0 && (
              <section
                className="border-turmeric/50 bg-turmeric-light rounded-xl border p-3"
                aria-labelledby="list-unclear-title"
                data-testid="list-unclear"
              >
                <h3
                  id="list-unclear-title"
                  className="text-turmeric-foreground flex items-center gap-2 text-sm font-bold"
                >
                  <HelpCircle className="size-4 shrink-0" aria-hidden />
                  {t('shopList.unclearTitle')}
                </h3>
                <ul className="divide-turmeric/30 divide-y">
                  {unclear.map(({ line: { line }, index }) => {
                    const near = (line.suggestions ?? []).flatMap((id) => {
                      const veg = byId.get(id)
                      return veg ? [veg] : []
                    })
                    return (
                      <li
                        key={index}
                        className="space-y-2 py-3 last:pb-0"
                        data-testid="list-unclear-line"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="min-w-0 text-sm font-semibold break-words">“{line.text}”</p>
                          <Button
                            type="button"
                            variant="ghost"
                            className="min-h-11 shrink-0 px-3 text-sm"
                            onClick={() => remove(index)}
                          >
                            {t('shopList.skip')}
                          </Button>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {near.map((veg) => (
                            <button
                              key={veg.id}
                              type="button"
                              disabled={!veg.inStock}
                              onClick={() => pick(index, veg.id)}
                              className="border-border bg-card hover:border-primary flex min-h-12 items-center gap-2 rounded-full border py-1 pr-4 pl-1 text-sm font-semibold disabled:opacity-60"
                            >
                              <span className="overflow-hidden rounded-full">
                                {photo(veg, 'xs')}
                              </span>
                              <span className="text-left">
                                {name(veg)}
                                {!veg.inStock && (
                                  <span className="text-muted-foreground block text-xs font-normal">
                                    {t('shopList.outOfStock')}
                                  </span>
                                )}
                              </span>
                            </button>
                          ))}
                          <select
                            className={`${SELECT_CLASS} w-auto min-w-44 flex-1`}
                            aria-label={t('shopList.pickFor', { text: line.text })}
                            value=""
                            onChange={(e) => pick(index, Number(e.target.value))}
                          >
                            <option value="" disabled>
                              {t('shopList.pickOther')}
                            </option>
                            {choices.map((veg) => (
                              <option key={veg.id} value={veg.id}>
                                {name(veg)}
                              </option>
                            ))}
                          </select>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </section>
            )}

            {ready.length > 0 && (
              <ul className="divide-border divide-y" data-testid="list-matched">
                {ready.map(({ line: p, index, count, total: lineTotal }) => (
                  <li
                    key={index}
                    className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-3 gap-y-2 py-3 first:pt-0"
                    data-testid={`list-line-${p.veg.id}`}
                  >
                    {photo(p.veg, 'sm')}
                    <div className="min-w-0">
                      <p className="leading-snug font-semibold break-words">{name(p.veg)}</p>
                      <p className="text-muted-foreground text-xs break-words">
                        {t('shopList.youWrote', { text: p.line.text })}
                      </p>
                      {(p.check || p.limited) && (
                        <p className="text-turmeric-foreground mt-0.5 flex items-center gap-1 text-xs font-medium">
                          <AlertTriangle className="size-3.5 shrink-0" aria-hidden />
                          {p.limited ? t('shopList.limited') : t('shopList.check')}
                        </p>
                      )}
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-11 shrink-0"
                      aria-label={t('shopList.remove', { name: name(p.veg) })}
                      onClick={() => remove(index)}
                    >
                      <X className="size-4" aria-hidden />
                    </Button>
                    <div className="col-span-3 flex flex-wrap items-center justify-between gap-2 sm:pl-15">
                      <div role="group" aria-label={name(p.veg)}>
                        <Stepper
                          count={count}
                          canIncrease={count < mostPacks(p)}
                          onChange={(next) => (next < 1 ? remove(index) : setCount(index, next))}
                        />
                      </div>
                      <p className="money-num text-sm">
                        {translatePackLabel(p.option.label, t)} × {count} ·{' '}
                        <span className="text-base font-bold">{formatPrice(lineTotal)}</span>
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {cannot.length > 0 && (
              <div className="bg-muted/60 space-y-1 rounded-xl p-3" data-testid="list-not-added">
                <p className="text-sm font-semibold">{t('shopList.notAddedTitle')}</p>
                <ul className="space-y-1 text-sm">
                  {cannot.map(({ line: p, index }) => (
                    <li key={index}>
                      <span className="font-medium">{p.veg ? name(p.veg) : p.line.text}</span>
                      {': '}
                      {p.kind === 'outOfStock' ? t('shopList.outOfStock') : t('shopList.notSold')}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        <DialogFooter sticky>
          {!planned ? (
            <Button
              type="button"
              disabled={!text.trim() || catalog.length === 0}
              loading={read.isPending}
              onClick={handleRead}
              data-testid="list-read"
            >
              {read.isPending ? t('shopList.reading') : t('shopList.read')}
            </Button>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                onClick={() => {
                  const isAssistants = !readLines && fromAssistant
                  if (isAssistants) setEditingAssistantList(true)
                  write(
                    withLines(isAssistants ? fromAssistant.map((l) => l.text).join('\n') : text),
                  )
                  setReadLines(null)
                  setChanges(NO_CHANGES)
                }}
              >
                {t('shopList.edit')}
              </Button>
              <Button
                type="button"
                className="min-h-11"
                disabled={ready.length === 0}
                onClick={handleAdd}
                data-testid="list-add"
              >
                {t('shopList.add', { count: ready.length, total: formatPrice(total) })}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
