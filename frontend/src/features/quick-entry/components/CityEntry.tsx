import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Save } from 'lucide-react'
import { ErrorState } from '@/components/EmptyState'
import { FormMessage } from '@/components/FormMessage'
import { ListSkeleton } from '@/components/Skeletons'
import { Button } from '@/components/ui/button'
import type { StaffCatalogItem } from '@/features/catalog/types'
import { useSaveSeenPrices, useSeenPrices } from '@/features/pricing/seenPrices'
import { useVegetableName } from '@/hooks/useVegetableName'
import { toApiError } from '@/lib/api'
import { fmtDayMonth } from '@/lib/dates'
import { translateUnit } from '@/lib/i18nFormatters'
import { dec, formatPrice, toApiMoney } from '@/lib/money'
import type { Reading } from '../reader'
import { useDraft, without, type Draft } from '../useDraft'
import { useEntryText } from '../useEntryText'
import { CheckList, type CheckRow } from './CheckList'
import { EntryBoard } from './EntryBoard'
import { EntryBox } from './EntryBox'
import { EntryLayout, SavedNote } from './EntryLayout'
import { NumberPad } from './NumberPad'

interface CityPrice {
  price: string
  /** The words as they were said, when they should be looked at once more. */
  check?: string
}

function fromReading({ entries }: Reading): Draft<CityPrice> {
  return Object.fromEntries(
    entries.flatMap(({ id, price, check }) => (price ? [[id, { price, check }]] : [])),
  )
}

/** Owner: what other shops and apps in the city sell for. Our suggestions follow it; our own prices stay. */
export function CityEntry({ vegetables }: { vegetables: StaffCatalogItem[] }) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const seen = useSeenPrices()
  const save = useSaveSeenPrices()
  const [draft, change] = useDraft<CityPrice>('city')
  const [picked, setPicked] = useState<{ id: number; order: number[] } | null>(null)
  const [savedCount, setSavedCount] = useState(0)

  const byId = useMemo(() => new Map(vegetables.map((v) => [Number(v.id), v])), [vegetables])
  const known = useMemo(() => new Map(seen.data?.map((one) => [one.vegetableId, one])), [seen.data])

  const entry = useEntryText(
    'prices',
    vegetables,
    (reading) => change((now) => ({ ...now, ...fromReading(reading) })),
    () => false,
  )
  /** Saved with the rest, also when somebody forgets to press "Fill in". */
  const values = useMemo(
    () => ({ ...draft, ...fromReading(entry.reading) }),
    [draft, entry.reading],
  )

  /** A price seen again today is news too: it counts for a week from today. Zero only takes something away. */
  const isNew = (id: number) => {
    const price = values[id]?.price
    return Boolean(price) && byId.has(id) && (dec(price).gt(0) || known.has(id))
  }
  const text = (price: string) =>
    dec(price).gt(0) ? formatPrice(price) : t('quickEntry.city.remove')

  if (seen.isLoading) return <ListSkeleton rows={6} />
  if (seen.isError)
    return (
      <ErrorState message={toApiError(seen.error).message} onRetry={() => void seen.refetch()} />
    )

  const rows: CheckRow[] = vegetables
    .filter(({ id }) => isNew(Number(id)))
    .map((vegetable) => {
      const { price, check } = values[Number(vegetable.id)]
      const ours = vegetable.pricePerUnit
      return {
        vegetable,
        warnings: check ? [t('quickEntry.youSaid', { words: check })] : [],
        value: (
          <span className="block text-right">
            <b className="text-primary">{text(price)}</b>
            {ours != null && (
              <span className="text-muted-foreground block text-xs">
                {t('quickEntry.city.ours', { price: formatPrice(ours) })}
              </span>
            )}
          </span>
        ),
      }
    })

  const saveAll = () =>
    save.mutate(
      rows.map(({ vegetable: { id } }) => ({
        vegetableId: Number(id),
        price: toApiMoney(values[Number(id)].price),
      })),
      {
        onSuccess: () => {
          setSavedCount(rows.length)
          change(() => ({}))
          entry.change('')
          window.scrollTo({ top: 0 })
        },
      },
    )

  const veg = picked ? (byId.get(picked.id) ?? null) : null
  const before = picked ? known.get(picked.id) : undefined
  const nextId = picked?.order[picked.order.indexOf(picked.id) + 1]
  const unit = veg ? translateUnit(veg.baseUnit, t) : ''

  return (
    <EntryLayout
      saved={
        savedCount > 0 && (
          <SavedNote
            title={t('quickEntry.city.saved', { count: savedCount })}
            next={[{ to: '/staff/quick-entry?for=prices', label: t('quickEntry.city.next') }]}
          />
        )
      }
      box={
        <EntryBox
          kind="city"
          text={entry.text}
          reading={entry.reading}
          onChange={entry.change}
          onTake={entry.take}
          onAskAi={null}
          isAsking={false}
          answer={null}
        >
          <p className="text-muted-foreground text-xs">{t('quickEntry.city.why')}</p>
        </EntryBox>
      }
      board={
        <EntryBoard
          title={t('quickEntry.prices.board')}
          hint={t('quickEntry.city.boardHint')}
          vegetables={vegetables}
          found={entry.found}
          onShowAll={() => entry.change('')}
          onPick={(id, order) => setPicked({ id, order })}
          tile={(vegetable) => {
            const id = Number(vegetable.id)
            const one = known.get(id)
            const isFilled = isNew(id)
            const price = isFilled ? text(values[id].price) : one ? formatPrice(one.price) : '?'
            return {
              tag: price,
              isNew: isFilled,
              line: (
                <>
                  {!isFilled && one && (
                    <span className="block">
                      {t('quickEntry.city.seenOn', { day: fmtDayMonth(one.seenOn) })}
                    </span>
                  )}
                  {vegetable.pricePerUnit != null &&
                    t('quickEntry.city.ours', { price: formatPrice(vegetable.pricePerUnit) })}
                </>
              ),
              label: isFilled
                ? t('quickEntry.prices.newPrice', { price })
                : one
                  ? price
                  : t('quickEntry.city.none'),
            }
          }}
        />
      }
      check={
        <>
          <CheckList
            title={t('quickEntry.city.check')}
            rows={rows}
            empty={t('quickEntry.city.empty')}
            summary={t('quickEntry.city.count', { count: rows.length })}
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
                {save.isError && (
                  <FormMessage tone="error">{toApiError(save.error).message}</FormMessage>
                )}
                <Button
                  type="button"
                  size="lg"
                  className="w-full"
                  loading={save.isPending}
                  onClick={saveAll}
                  data-testid="city-save"
                >
                  {!save.isPending && <Save aria-hidden />}
                  {t('quickEntry.city.save', { count: rows.length })}
                </Button>
                <p className="text-muted-foreground text-center text-xs">
                  {t('quickEntry.city.saveHint')}
                </p>
              </div>
            }
          />
          <NumberPad
            vegetable={veg}
            facts={
              veg &&
              [
                veg.pricePerUnit != null &&
                  t('quickEntry.city.ours', { price: formatPrice(veg.pricePerUnit) }),
                before && t('quickEntry.city.seenOn', { day: fmtDayMonth(before.seenOn) }),
              ]
                .filter(Boolean)
                .join(' · ')
            }
            fields={
              picked && veg
                ? [
                    {
                      key: 'price',
                      label: t('quickEntry.city.field'),
                      value: values[picked.id]?.price ?? '',
                      now: before ? dec(before.price).toString() : undefined,
                      before: '₹',
                      after: ` /${unit}`,
                      places: 2,
                      chips: [
                        ...(before
                          ? [{ value: '0', label: t('quickEntry.city.remove'), isWide: true }]
                          : []),
                        ...[-5, -2, 2, 5].map((by) => ({
                          by,
                          label: by > 0 ? `+${by}` : `−${-by}`,
                        })),
                      ],
                    },
                  ]
                : []
            }
            onChange={(_, price) =>
              picked &&
              change((current) =>
                price ? { ...current, [picked.id]: { price } } : without(current, [picked.id]),
              )
            }
            onRemove={
              picked && draft[picked.id]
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
