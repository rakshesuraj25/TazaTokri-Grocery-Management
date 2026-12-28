import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router-dom'
import { Save } from 'lucide-react'
import { toast } from 'sonner'
import { AiMark } from '@/components/AiMark'
import { FormMessage } from '@/components/FormMessage'
import { Button } from '@/components/ui/button'
import type { AssistantPriceLine } from '@/features/assistant/types'
import { assistantErrorText } from '@/features/assistant/errorText'
import type { StaffCatalogItem } from '@/features/catalog/types'
import {
  dailyPricesApi,
  useApplyDailyPrices,
  useDailyPrices,
  useDailyPricesAction,
  type DailyPrices,
} from '@/features/pricing/dailyPrices'
import { useVegetableName } from '@/hooks/useVegetableName'
import { toApiError } from '@/lib/api'
import { formatQtyWithUnit, translateUnit } from '@/lib/i18nFormatters'
import { dec, formatPrice, toApiMoney } from '@/lib/money'
import type { Reading } from '../reader'
import { useDraft, without, type Draft } from '../useDraft'
import { useEntryText } from '../useEntryText'
import { CheckList, type CheckRow } from './CheckList'
import { EntryBoard } from './EntryBoard'
import { EntryBox } from './EntryBox'
import { EntryLayout, OtherWays, SavedNote } from './EntryLayout'
import { NumberPad, type PadChip } from './NumberPad'

interface NewPrice {
  price: string
  /** The words as they were said, when they should be looked at once more. */
  check?: string
  /** Taken from the suggestions as it was. The price history says so. */
  suggested?: boolean
}

/** From this change on, somebody should look twice: it is mostly a slip of the finger. */
const BIG_CHANGE_PERCENT = 30

/** What the assistant hands over when its button "Check" is pressed. */
export interface PriceEntryState {
  prices?: AssistantPriceLine[]
}

function fromAssistant(lines: AssistantPriceLine[]): Draft<NewPrice> {
  return Object.fromEntries(
    lines.map((line) => [line.vegetableId, { price: dec(line.price).toString() }]),
  )
}

/** Owner: new selling prices for many vegetables at once. */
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
  const [picked, setPicked] = useState<{ id: number; order: number[] } | null>(null)
  const [saved, setSaved] = useState<{ count: number; before: Record<number, string> } | null>(null)
  const apply = useApplyDailyPrices()
  const undo = useApplyDailyPrices()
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
    change((now) => ({ ...now, ...fromAssistant(handed) }))
  }

  const fill = (reading: Reading) =>
    change((now) => {
      const next = { ...now }
      for (const { id, price, check } of reading.entries) if (price) next[id] = { price, check }
      return next
    })
  const entry = useEntryText('prices', vegetables, fill, (answer) => {
    if (!answer.prices?.length) return false
    change((now) => ({ ...now, ...fromAssistant(answer.prices!) }))
    return true
  })

  /** Saved with the rest, also when somebody forgets to press "Fill in". */
  const values: Draft<NewPrice> = useMemo(() => {
    const all = { ...draft }
    for (const { id, price, check } of entry.reading.entries) if (price) all[id] = { price, check }
    return all
  }, [draft, entry.reading])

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

  const rows: CheckRow[] = vegetables
    .filter((vegetable) => isNew(Number(vegetable.id)))
    .map((vegetable) => {
      const id = Number(vegetable.id)
      const { price, check } = values[id]
      const before = now(id)
      const hint = hints.get(id)
      const warnings: string[] = []
      if (check) warnings.push(t('quickEntry.youSaid', { words: check }))
      if (hint && dec(price).lt(hint.cost))
        warnings.push(
          t(hint.basis === 'PURCHASE' ? 'quickEntry.belowPaid' : 'quickEntry.belowMarket', {
            price: formatPrice(hint.cost),
          }),
        )
      if (before) {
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
            {before && <s className="text-muted-foreground mr-1.5">{formatPrice(before)}</s>}
            <b className="text-primary">{formatPrice(price)}</b>
          </>
        ),
      }
    })

  const save = () => {
    const prices = rows.map(({ vegetable }) => {
      const id = Number(vegetable.id)
      return {
        vegetableId: id,
        price: toApiMoney(values[id].price),
        byHand: !values[id].suggested,
      }
    })
    const before = Object.fromEntries(
      prices.flatMap(({ vegetableId }) => {
        const price = now(vegetableId)
        return price ? [[vegetableId, toApiMoney(price)]] : []
      }),
    )
    apply.mutate(prices, {
      onSuccess: () => {
        setSaved({ count: prices.length, before })
        change(() => ({}))
        entry.change('')
        window.scrollTo({ top: 0 })
      },
    })
  }

  const takeBack = () => {
    if (!saved) return
    undo.mutate(
      Object.entries(saved.before).map(([id, price]) => ({
        vegetableId: Number(id),
        price,
        byHand: true,
      })),
      {
        onSuccess: () => {
          toast.success(t('quickEntry.prices.undone'))
          setSaved(null)
        },
        onError: (error) => toast.error(toApiError(error).message),
      },
    )
  }

  const suggest = (data: DailyPrices | undefined) =>
    change((current) => {
      const next = { ...current }
      for (const line of data?.lines ?? []) {
        if (only && !only.has(line.vegetableId)) continue
        next[line.vegetableId] = { price: dec(line.suggested).toString(), suggested: true }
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
  const canSuggest = (daily.data?.lines ?? []).some(
    (line) => byId.has(line.vegetableId) && !now(line.vegetableId)?.eq(line.suggested),
  )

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
            title={t('quickEntry.prices.saved', { count: saved.count })}
            onUndo={Object.keys(saved.before).length > 0 ? takeBack : undefined}
            isUndoing={undo.isPending}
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
            const price = isFilled ? formatPrice(values[id].price) : before && formatPrice(before)
            return {
              tag: price ?? '?',
              isNew: isFilled,
              line: isFilled
                ? before
                  ? t('quickEntry.prices.was', { price: formatPrice(before) })
                  : t('quickEntry.isNew')
                : `/${translateUnit(vegetable.baseUnit, t)}`,
              label: isFilled
                ? t('quickEntry.prices.newPrice', { price })
                : (price ?? t('quickEntry.prices.none')),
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
            summary={t('quickEntry.prices.count', { count: rows.length })}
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
                {apply.isError && (
                  <FormMessage tone="error">{toApiError(apply.error).message}</FormMessage>
                )}
                <Button
                  type="button"
                  size="lg"
                  className="w-full"
                  loading={apply.isPending}
                  onClick={save}
                  data-testid="entry-save"
                >
                  {!apply.isPending && <Save aria-hidden />}
                  {t('quickEntry.prices.save', { count: rows.length })}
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
                  {hint &&
                    ` · ${t(hint.basis === 'PURCHASE' ? 'quickEntry.prices.paid' : 'quickEntry.prices.market', { price: formatPrice(hint.cost) })}`}
                  {dec(veg.stock).gt(0) &&
                    ` · ${t('quickEntry.inStock', { amount: formatQtyWithUnit(veg.stock, veg.baseUnit, t, 1) })}`}
                </>
              )
            }
            fields={
              picked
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
                  ]
                : []
            }
            onChange={(_key, price) =>
              picked &&
              change((current) =>
                price ? { ...current, [picked.id]: { price } } : without(current, [picked.id]),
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
