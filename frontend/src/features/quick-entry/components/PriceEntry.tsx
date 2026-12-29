import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router-dom'
import { Package, Save } from 'lucide-react'
import { toast } from 'sonner'
import { AiMark } from '@/components/AiMark'
import { FormMessage } from '@/components/FormMessage'
import { Button } from '@/components/ui/button'
import type { AssistantPriceLine } from '@/features/assistant/types'
import { assistantErrorText } from '@/features/assistant/errorText'
import type { StaffCatalogItem } from '@/features/catalog/types'
import { useRecordAdjustment } from '@/features/inventory/hooks'
import {
  dailyPricesApi,
  useApplyDailyPrices,
  useDailyPrices,
  useDailyPricesAction,
  type DailyPriceLine,
  type DailyPrices,
} from '@/features/pricing/dailyPrices'
import { useCountStock } from '@/features/stock-count/api'
import { useVegetableName } from '@/hooks/useVegetableName'
import { toApiError } from '@/lib/api'
import { formatQtyWithUnit, translateUnit } from '@/lib/i18nFormatters'
import { dec, formatPrice, toApiMoney, toApiQty } from '@/lib/money'
import type { Reading } from '../reader'
import { cityText } from '@/features/pricing/cityText'
import { useDraft, without, type Draft } from '../useDraft'
import { useEntryText } from '../useEntryText'
import { CheckList, type CheckRow } from './CheckList'
import { EntryBoard } from './EntryBoard'
import { EntryBox } from './EntryBox'
import { EntryLayout, OtherWays, SavedNote } from './EntryLayout'
import { NumberPad, type PadChip } from './NumberPad'

interface NewPrice {
  /** Empty: the price stays, only the stock is set right. */
  price: string
  /** What is in the shop now, when that is not what the app says. */
  stock?: string
  /** The words as they were said, when they should be looked at once more. */
  check?: string
  /** Taken from the suggestions as it was. The price history says so. */
  suggested?: boolean
}

/** From this change on, somebody should look twice: it is mostly a slip of the finger. */
const BIG_CHANGE_PERCENT = 30

/** So far below what the city pays, it is probably too cheap. A little below is fine. */
const FAR_BELOW_CITY = 0.85

/** One piece or bunch for this much is mostly the price of a whole kilo. */
const DEAR_PIECE = 100

/** What the assistant hands over when its button "Check" is pressed. */
export interface PriceEntryState {
  prices?: AssistantPriceLine[]
}

const isFarBelowCity = (price: string, hint: DailyPriceLine | undefined) =>
  hint?.citySells != null && dec(price).lt(dec(hint.citySells).times(FAR_BELOW_CITY))

/** New prices on top of what is filled in. A stock that was set right stays. */
function withPrices(now: Draft<NewPrice>, prices: Draft<NewPrice>): Draft<NewPrice> {
  const next = { ...now }
  for (const [id, one] of Object.entries(prices))
    next[Number(id)] = { stock: now[Number(id)]?.stock, ...one }
  return next
}

function fromAssistant(lines: AssistantPriceLine[]): Draft<NewPrice> {
  return Object.fromEntries(
    lines.map((line) => [line.vegetableId, { price: dec(line.price).toString() }]),
  )
}

function fromReading({ entries }: Reading): Draft<NewPrice> {
  return Object.fromEntries(
    entries.flatMap(({ id, price, check }) => (price ? [[id, { price, check }]] : [])),
  )
}

/** Owner: new selling prices for many vegetables at once, and on the same tap what is really in the shop. */
export function PriceEntry({
  vegetables,
  only,
  onShowAll,
}: {
  vegetables: StaffCatalogItem[]
  /** Only these, for example what was just bought. */
  only: Set<number> | null
  onShowAll: () => void
}) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const [draft, change] = useDraft<NewPrice>('prices')
  // Opened for one vegetable, for example from the catalog: its keys are open at once.
  const [picked, setPicked] = useState<{ id: number; order: number[] } | null>(() =>
    only?.size === 1 ? { id: [...only][0], order: [...only] } : null,
  )
  const [saved, setSaved] = useState<{
    /** Vegetables with a new price. */
    prices: number
    before: Record<number, string>
    /** How much was added or taken off, by vegetable. */
    stock: Record<number, string>
  } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [isUndoing, setIsUndoing] = useState(false)
  const apply = useApplyDailyPrices()
  const count = useCountStock()
  const adjust = useRecordAdjustment()
  const daily = useDailyPrices()
  const askAi = useDailyPricesAction(dailyPricesApi.askAi)

  const byId = useMemo(() => new Map(vegetables.map((v) => [Number(v.id), v])), [vegetables])
  const hints = useMemo(
    () => new Map(daily.data?.lines.map((line) => [line.vegetableId, line])),
    [daily.data],
  )

  // Prices the assistant filled in: taken over once, when its button opened this page.
  const handed = (useLocation().state as PriceEntryState | null)?.prices
  const [taken, setTaken] = useState<AssistantPriceLine[] | undefined>(undefined)
  if (handed && handed !== taken) {
    setTaken(handed)
    change((now) => withPrices(now, fromAssistant(handed)))
  }

  const fill = (reading: Reading) => change((now) => withPrices(now, fromReading(reading)))
  const entry = useEntryText('prices', vegetables, fill, (answer) => {
    if (!answer.prices?.length) return false
    change((now) => withPrices(now, fromAssistant(answer.prices!)))
    return true
  })

  /** Saved with the rest, also when somebody forgets to press "Fill in". */
  const values: Draft<NewPrice> = useMemo(
    () => withPrices(draft, fromReading(entry.reading)),
    [draft, entry.reading],
  )

  const now = (id: number) => {
    const price = byId.get(id)?.pricePerUnit
    return price != null && dec(price).gt(0) ? dec(price) : null
  }
  /** Filled in, a possible price, and not the one it has already. */
  const isNew = (id: number) => {
    const price = values[id]?.price
    if (!price || !byId.has(id) || !dec(price).gt(0)) return false
    return !now(id)?.eq(dec(price))
  }
  const hasNewStock = (id: number) => {
    const stock = values[id]?.stock
    const vegetable = byId.get(id)
    return Boolean(stock && vegetable && !dec(stock).eq(vegetable.stock))
  }
  const amount = (vegetable: StaffCatalogItem, stock: string | number = vegetable.stock) =>
    formatQtyWithUnit(stock, vegetable.baseUnit, t, 1)

  const rows: CheckRow[] = vegetables
    .filter(({ id }) => isNew(Number(id)) || hasNewStock(Number(id)))
    .map((vegetable) => {
      const id = Number(vegetable.id)
      const { price, check, stock } = values[id]
      const hasNewPrice = isNew(id)
      const before = now(id)
      const hint = hints.get(id)
      const warnings: string[] = []
      if (hasNewPrice && check) warnings.push(t('quickEntry.youSaid', { words: check }))
      const isBelowCost = hasNewPrice && hint?.cost != null && dec(price).lt(hint.cost)
      if (hasNewPrice && vegetable.baseUnit !== 'KG' && dec(price).gte(DEAR_PIECE))
        warnings.push(
          t('quickEntry.dearPiece', {
            price: formatPrice(price),
            unit: translateUnit(vegetable.baseUnit, t),
          }),
        )
      if (hasNewPrice && !isBelowCost && isFarBelowCity(price, hint))
        warnings.push(cityText(hint, t, 'quickEntry.belowCity'))
      if (isBelowCost)
        warnings.push(
          t(hint.basis === 'PURCHASE' ? 'quickEntry.belowPaid' : 'quickEntry.belowMarket', {
            price: formatPrice(hint.cost),
          }),
        )
      if (hasNewPrice && before) {
        const percent = dec(price).minus(before).div(before).times(100).round().toNumber()
        if (Math.abs(percent) >= BIG_CHANGE_PERCENT)
          warnings.push(
            t(percent > 0 ? 'quickEntry.muchMore' : 'quickEntry.muchLess', {
              percent: Math.abs(percent),
            }),
          )
      }
      return {
        vegetable,
        warnings,
        value: (
          <>
            {hasNewPrice && (
              <span className="block text-right">
                {before && <s className="text-muted-foreground mr-1.5">{formatPrice(before)}</s>}
                <b className="text-primary">{formatPrice(price)}</b>
              </span>
            )}
            {hasNewStock(id) && (
              <span className="block text-right">
                <s className="text-muted-foreground mr-1.5">{amount(vegetable)}</s>
                <b className="text-primary">{amount(vegetable, stock)}</b>
              </span>
            )}
          </>
        ),
      }
    })

  const newPrices = rows.filter(({ vegetable }) => isNew(Number(vegetable.id))).length
  const newStocks = rows.filter(({ vegetable }) => hasNewStock(Number(vegetable.id))).length

  /**
   * The prices go together, then every stock as a count of its own. What is saved leaves the list at once, so after a
   * lost connection a second press only saves the rest.
   */
  const save = async () => {
    const ids = rows.map(({ vegetable }) => Number(vegetable.id))
    const prices = ids.filter(isNew).map((id) => ({
      vegetableId: id,
      price: toApiMoney(values[id].price),
      byHand: !values[id].suggested,
    }))
    const stocks = ids.filter(hasNewStock).map((id) => ({ id, stock: values[id].stock! }))
    const before: Record<number, string> = {}
    for (const { vegetableId } of prices) {
      const price = now(vegetableId)
      if (price) before[vegetableId] = toApiMoney(price)
    }
    const done = { prices: 0, before, stock: {} as Record<number, string> }
    setError(null)
    setIsSaving(true)
    try {
      if (prices.length > 0) await apply.mutateAsync(prices)
      done.prices = prices.length
      entry.change('')
      change(() => Object.fromEntries(stocks.map(({ id, stock }) => [id, { price: '', stock }])))
      for (const { id, stock } of stocks) {
        const counted = await count.mutateAsync({ vegetableId: id, counted: toApiQty(stock) })
        done.stock[id] = toApiQty(counted.difference)
        change((current) => without(current, [id]))
      }
    } catch (failure) {
      setError(toApiError(failure).message)
    }
    setIsSaving(false)
    if (done.prices > 0 || Object.keys(done.stock).length > 0) {
      setSaved(done)
      window.scrollTo({ top: 0 })
    }
  }

  const takeBack = async () => {
    if (!saved) return
    setIsUndoing(true)
    try {
      const prices = Object.entries(saved.before)
      if (prices.length > 0)
        await apply.mutateAsync(
          prices.map(([id, price]) => ({ vegetableId: Number(id), price, byHand: true })),
        )
      let left = { ...saved, prices: 0, before: {} }
      // The difference goes back, not the earlier number: what was sold in between stays sold.
      for (const [id, difference] of Object.entries(saved.stock)) {
        if (!dec(difference).isZero())
          await adjust.mutateAsync({
            vegetableId: id,
            quantity: toApiQty(dec(difference).negated()),
            note: 'Undo of a stock correction',
          })
        left = { ...left, stock: without(left.stock, [Number(id)]) }
        setSaved(left)
      }
      toast.success(t('quickEntry.prices.undone'))
      setSaved(null)
    } catch (failure) {
      toast.error(toApiError(failure).message)
    }
    setIsUndoing(false)
  }

  const suggest = (data: DailyPrices | undefined) =>
    change((current) => {
      const next = { ...current }
      for (const line of data?.lines ?? []) {
        if (only && !only.has(line.vegetableId)) continue
        // A big jump is looked at by itself: a tap on the vegetable shows its suggestion.
        if (line.bigChange && !only) continue
        next[line.vegetableId] = {
          stock: current[line.vegetableId]?.stock,
          price: dec(line.suggested).toString(),
          suggested: true,
        }
      }
      return next
    })
  const suggestAll = () => {
    if (!daily.data?.aiOn || daily.data.aiAt) return suggest(daily.data)
    // Not asked today: the AI looks at them first. When it does not answer, our own sums are still there.
    askAi.mutate(undefined, {
      onSuccess: suggest,
      onError: (error) => {
        toast.warning(assistantErrorText(t, error))
        suggest(daily.data)
      },
    })
  }
  const bigChanges = only
    ? []
    : (daily.data?.lines ?? []).filter((line) => line.bigChange && byId.has(line.vegetableId))
  const canSuggest = (daily.data?.lines ?? []).some(
    (line) =>
      byId.has(line.vegetableId) &&
      (only || !line.bigChange) &&
      !now(line.vegetableId)?.eq(line.suggested),
  )

  const put = (id: number, value: Partial<NewPrice>) =>
    change((current) => {
      const next = { ...(current[id] ?? { price: '' }), ...value }
      return next.price || next.stock ? { ...current, [id]: next } : without(current, [id])
    })

  const shown = entry.found ?? (only ? vegetables.filter((v) => only.has(Number(v.id))) : null)
  const veg = picked ? (byId.get(picked.id) ?? null) : null
  const at = picked ? picked.order.indexOf(picked.id) : -1
  const nextId = picked?.order[at + 1]
  const hint = picked ? hints.get(picked.id) : undefined
  const unit = veg ? translateUnit(veg.baseUnit, t) : ''

  const chips: PadChip[] = [
    ...(hint
      ? [
          {
            value: dec(hint.suggested).toString(),
            isWide: true,
            label: (
              <>
                {hint.byAi && <AiMark size="sm" />}
                {t('quickEntry.prices.suggestedChip', { price: formatPrice(hint.suggested) })}
              </>
            ),
          },
        ]
      : []),
    ...[-5, -2, 2, 5].map((by) => ({ by, label: by > 0 ? `+${by}` : `−${-by}` })),
  ]

  return (
    <EntryLayout
      saved={
        saved && (
          <SavedNote
            title={[
              saved.prices > 0 && t('quickEntry.prices.saved', { count: saved.prices }),
              Object.keys(saved.stock).length > 0 &&
                t('quickEntry.prices.stockSaved', { count: Object.keys(saved.stock).length }),
            ]
              .filter(Boolean)
              .join(' · ')}
            onUndo={
              Object.keys(saved.before).length + Object.keys(saved.stock).length > 0
                ? () => void takeBack()
                : undefined
            }
            isUndoing={isUndoing}
            next={[
              { to: '/staff/price-poster', label: t('nav.pricePoster') },
              { to: '/display/prices', label: t('staff.sidebar.priceBoard') },
            ]}
          />
        )
      }
      box={
        <EntryBox
          kind="prices"
          text={entry.text}
          reading={entry.reading}
          onChange={entry.change}
          onTake={entry.take}
          onAskAi={entry.askAi}
          isAsking={entry.isAsking}
          answer={entry.answer}
        >
          {canSuggest && (
            <Button
              type="button"
              variant="outline"
              className="h-auto min-h-11 w-full py-2 whitespace-normal"
              loading={askAi.isPending}
              onClick={suggestAll}
              data-testid="entry-suggest"
            >
              {!askAi.isPending && daily.data?.aiOn && <AiMark size="sm" />}
              {t(askAi.isPending ? 'quickEntry.asking' : 'quickEntry.prices.suggestAll')}
            </Button>
          )}
          {bigChanges.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              className="text-turmeric-foreground h-auto min-h-11 w-full py-2 text-xs whitespace-normal"
              onClick={() =>
                setPicked({
                  id: bigChanges[0].vegetableId,
                  order: bigChanges.map((line) => line.vegetableId),
                })
              }
              data-testid="entry-big-changes"
            >
              {t('quickEntry.prices.bigChanges', { count: bigChanges.length })}
            </Button>
          )}
          <OtherWays
            links={[
              { to: '/staff/pricing', label: t('quickEntry.prices.list') },
              { to: '/staff/price-suggestions', label: t('nav.dailyPrices') },
            ]}
          />
        </EntryBox>
      }
      board={
        <EntryBoard
          title={t('quickEntry.prices.board')}
          hint={t('quickEntry.prices.boardHint')}
          vegetables={vegetables}
          found={shown}
          onShowAll={() => {
            entry.change('')
            onShowAll()
          }}
          onPick={(id, order) => setPicked({ id, order })}
          tile={(vegetable) => {
            const id = Number(vegetable.id)
            const before = now(id)
            const isFilled = isNew(id)
            const stock = amount(vegetable, hasNewStock(id) ? values[id].stock : undefined)
            const price = isFilled ? formatPrice(values[id].price) : before && formatPrice(before)
            return {
              tag: (
                <>
                  {price ?? '?'}
                  <span className="text-[0.6875rem] font-semibold">
                    /{translateUnit(vegetable.baseUnit, t)}
                  </span>
                </>
              ),
              isNew: isFilled || hasNewStock(id),
              line: (
                <>
                  {isFilled &&
                    (before
                      ? t('quickEntry.prices.was', { price: formatPrice(before) })
                      : t('quickEntry.isNew'))}
                  <span className="flex items-start gap-1">
                    <Package className="mt-px size-3 shrink-0" aria-hidden />
                    {stock}
                  </span>
                </>
              ),
              label: `${
                isFilled
                  ? t('quickEntry.prices.newPrice', { price })
                  : (price ?? t('quickEntry.prices.none'))
              }, ${t(hasNewStock(id) ? 'quickEntry.prices.newStock' : 'quickEntry.inStock', { amount: stock })}`,
            }
          }}
        />
      }
      check={
        <>
          <CheckList
            title={t('quickEntry.prices.check')}
            rows={rows}
            empty={t('quickEntry.prices.empty')}
            summary={
              <>
                {newPrices > 0 && (
                  <span className="block">
                    {t('quickEntry.prices.count', { count: newPrices })}
                  </span>
                )}
                {newStocks > 0 && (
                  <span className="block">
                    {t('quickEntry.prices.stockCount', { count: newStocks })}
                  </span>
                )}
              </>
            }
            onOpen={(id) => setPicked({ id, order: rows.map((row) => Number(row.vegetable.id)) })}
            onRemove={(id) => {
              change((current) => without(current, [id]))
              if (entry.reading.entries.some((one) => one.id === id)) entry.change('')
            }}
            onClear={() => {
              change(() => ({}))
              entry.change('')
            }}
            footer={
              <div className="space-y-2">
                {error && <FormMessage tone="error">{error}</FormMessage>}
                <Button
                  type="button"
                  size="lg"
                  className="w-full"
                  loading={isSaving}
                  onClick={() => void save()}
                  data-testid="entry-save"
                >
                  {!isSaving && <Save aria-hidden />}
                  {t(newStocks > 0 ? 'quickEntry.prices.saveAll' : 'quickEntry.prices.save', {
                    count: newPrices + newStocks,
                  })}
                </Button>
                <p className="text-muted-foreground text-center text-xs">
                  {t('quickEntry.prices.saveHint')}
                </p>
              </div>
            }
          />
          <NumberPad
            vegetable={veg}
            facts={
              veg && (
                <>
                  {now(Number(veg.id))
                    ? t('quickEntry.prices.now', { price: formatPrice(now(Number(veg.id))), unit })
                    : t('quickEntry.prices.none')}
                  {hint?.cost != null &&
                    ` · ${t(hint.basis === 'PURCHASE' ? 'quickEntry.prices.paid' : 'quickEntry.prices.market', { price: formatPrice(hint.cost) })}`}
                  {hint?.citySells != null && ` · ${cityText(hint, t)}`}
                </>
              )
            }
            fields={
              picked && veg
                ? [
                    {
                      key: 'price',
                      label: t('quickEntry.prices.field'),
                      value: values[picked.id]?.price ?? '',
                      now: now(picked.id)?.toString(),
                      before: '₹',
                      after: ` /${unit}`,
                      places: 2,
                      chips,
                    },
                    {
                      key: 'stock',
                      label: t('quickEntry.prices.stockField'),
                      value: values[picked.id]?.stock ?? '',
                      now: dec(veg.stock).toString(),
                      after: ` ${unit}`,
                      places: veg.baseUnit === 'KG' ? 3 : 0,
                      chips: [
                        { value: '0', label: t('quickEntry.prices.soldOut') },
                        ...[-1, 1, 5, 10].map((by) => ({ by, label: by > 0 ? `+${by}` : '−1' })),
                      ],
                    },
                  ]
                : []
            }
            onChange={(key, value) =>
              picked &&
              put(
                picked.id,
                key === 'stock'
                  ? { stock: value || undefined }
                  : { price: value, check: undefined, suggested: undefined },
              )
            }
            onRemove={
              picked && values[picked.id]
                ? () => change((current) => without(current, [picked.id]))
                : null
            }
            onNext={
              picked && nextId !== undefined
                ? () => setPicked({ id: nextId, order: picked.order })
                : null
            }
            nextName={nextId !== undefined ? name(byId.get(nextId)!) : undefined}
            onClose={() => setPicked(null)}
          />
        </>
      }
    />
  )
}
