import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { PackageCheck } from 'lucide-react'
import { Field } from '@/components/Field'
import { FormMessage } from '@/components/FormMessage'
import { SELECT_CLASS } from '@/components/formStyles'
import { MoneyRow } from '@/components/MoneyRow'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { StaffCatalogItem } from '@/features/catalog/types'
import type { PurchasePrefill } from '@/features/inventory/buyListApi'
import { useCreatePurchase, useSuppliers } from '@/features/purchase/hooks'
import type { VegetableRates } from '@/features/purchase/types'
import { useVegetableName } from '@/hooks/useVegetableName'
import { api, toApiError } from '@/lib/api'
import { fmtDate, todayIST } from '@/lib/dates'
import { formatQtyWithUnit, translateUnit } from '@/lib/i18nFormatters'
import {
  dec,
  formatMoney,
  formatPrice,
  isValidDecimal,
  mulMoney,
  sumMoney,
  toApiMoney,
  toApiQty,
} from '@/lib/money'
import type { Reading } from '../reader'
import { useDraft, without, type Draft } from '../useDraft'
import { useEntryText } from '../useEntryText'
import { CheckList, type CheckRow } from './CheckList'
import { EntryBoard } from './EntryBoard'
import { EntryBox } from './EntryBox'
import { EntryLayout, OtherWays, SavedNote } from './EntryLayout'
import { NumberPad } from './NumberPad'

interface NewStock {
  quantity: string
  /** Empty: as last time, when that is known. */
  rate: string
  check?: string
}

const LAST_SUPPLIER = 'tazatokri.quick-entry.supplier'
const RATE_DAYS = 90
const QUANTITIES = ['5', '10', '20', '25', '50']

function lastSupplier(): string {
  try {
    return localStorage.getItem(LAST_SUPPLIER) ?? ''
  } catch {
    return ''
  }
}

const newKey = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `quick-${Date.now()}-${Math.random()}`

/** What came to the shop today, for many vegetables at once. It is saved as one purchase from one supplier. */
export function StockEntry({
  vegetables,
  isOwner,
}: {
  vegetables: StaffCatalogItem[]
  /** Only the owner sees older rates and sets prices. */
  isOwner: boolean
}) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const [draft, change] = useDraft<NewStock>('stock')
  const [picked, setPicked] = useState<{ id: number; order: number[] } | null>(null)
  const [chosen, setChosen] = useState<string | null>(null)
  const [cost, changeCost] = useDraft<string>('transport')
  const setTransport = (value: string) => changeCost(() => ({ 0: value }))
  const [saved, setSaved] = useState<{
    ids: number[]
    total: string
    purchase: number | string
  } | null>(null)
  /** One key for one delivery: a second press, or a try after a lost connection, saves it only once. */
  const [key, setKey] = useState(newKey)
  const create = useCreatePurchase()
  const suppliers = useSuppliers(true)
  const rates = useQuery({
    queryKey: ['purchase', 'rate-comparison', RATE_DAYS],
    queryFn: () => api.get<VegetableRates[]>(`/api/suppliers/rate-comparison?days=${RATE_DAYS}`),
    enabled: isOwner,
  })

  const byId = useMemo(() => new Map(vegetables.map((v) => [Number(v.id), v])), [vegetables])
  const sellers = useMemo(
    () => new Map(rates.data?.map((one) => [one.vegetableId, one.suppliers])),
    [rates.data],
  )

  const put = (reading: Reading) => {
    if (reading.transport) setTransport(reading.transport)
    change((now) => {
      const next = { ...now }
      for (const { id, quantity, rate, check } of reading.entries)
        next[id] = {
          quantity: quantity ?? now[id]?.quantity ?? '',
          rate: rate ?? now[id]?.rate ?? '',
          check,
        }
      return next
    })
  }
  const entry = useEntryText('stock', vegetables, put, (answer, reading) => {
    const form = answer.forms?.[0]
    if (!form?.items.length) return false
    if (reading.transport) setTransport(reading.transport)
    if (form.supplierId) setChosen(String(form.supplierId))
    change((now) => ({
      ...now,
      ...Object.fromEntries(
        form.items.map((item) => [
          item.vegetableId,
          {
            quantity: dec(item.quantity).toString(),
            rate: item.rate == null ? '' : dec(item.rate).toString(),
          },
        ]),
      ),
    }))
    return true
  })

  /** Saved with the rest, also when somebody forgets to press "Fill in". */
  const values: Draft<NewStock> = useMemo(() => {
    const all = { ...draft }
    for (const { id, quantity, rate, check } of entry.reading.entries)
      all[id] = {
        quantity: quantity ?? all[id]?.quantity ?? '',
        rate: rate ?? all[id]?.rate ?? '',
        check,
      }
    return all
  }, [draft, entry.reading])
  const isFilled = (id: number) =>
    byId.has(id) && Boolean(values[id]?.quantity) && dec(values[id].quantity).gt(0)
  const filled = vegetables.filter((vegetable) => isFilled(Number(vegetable.id)))

  // The one who sold most of these before, else the one chosen last time on this device.
  const usual = useMemo(() => {
    const counts = new Map<number, number>()
    for (const [id, line] of Object.entries(values))
      if (line.quantity)
        for (const { supplierId } of sellers.get(Number(id)) ?? [])
          counts.set(supplierId, (counts.get(supplierId) ?? 0) + 1)
    const best = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0]
    return best === undefined ? lastSupplier() : String(best)
  }, [values, sellers])
  const isKnown = (id: string) => suppliers.data?.some((one) => String(one.id) === id) ?? false
  const supplier = chosen ?? (isKnown(usual) ? usual : '')

  /** What this vegetable cost the last time: from this supplier if we know it, else from the last one who sold it. */
  const lastRate = (id: number) => {
    const list = sellers.get(id) ?? []
    const latest = [...list].sort((a, b) => b.lastDate.localeCompare(a.lastDate))[0]
    return list.find((one) => String(one.supplierId) === supplier) ?? latest
  }
  const rateOf = (id: number) => {
    const typed = values[id]?.rate
    if (typed) return dec(typed)
    const last = lastRate(id)
    return last ? dec(last.lastRate) : dec(0)
  }
  const totalOf = (id: number) => mulMoney(rateOf(id), values[id].quantity)

  const rows: CheckRow[] = filled.map((vegetable) => {
    const id = Number(vegetable.id)
    const { quantity, rate, check } = values[id]
    const last = lastRate(id)
    const warnings: string[] = []
    if (check) warnings.push(t('quickEntry.youSaid', { words: check }))
    if (rateOf(id).lte(0)) warnings.push(t('quickEntry.stock.rateMissing'))
    else if (!rate && last)
      warnings.push(t('quickEntry.stock.rateAsBefore', { date: fmtDate(last.lastDate) }))
    return {
      vegetable,
      warnings,
      value: (
        <>
          <b>{formatQtyWithUnit(quantity, vegetable.baseUnit, t)}</b>
          {rateOf(id).gt(0) && (
            <span className="text-muted-foreground">
              {` × ${formatPrice(rateOf(id))} = `}
              <b className="text-primary">{formatMoney(totalOf(id))}</b>
            </span>
          )}
        </>
      ),
    }
  })

  const missingRates = filled.filter((v) => rateOf(Number(v.id)).lte(0)).length
  const transport = cost[0] ?? entry.reading.transport ?? ''
  const transportCost = transport && isValidDecimal(transport, 2) ? transport : '0'
  const isTransportOk = !transport || (isValidDecimal(transport, 2) && dec(transport).gte(0))
  const total = sumMoney([...filled.map((v) => totalOf(Number(v.id))), transportCost])

  const clear = () => {
    change(() => ({}))
    entry.change('')
    changeCost(() => ({}))
  }
  const save = () =>
    create.mutate(
      {
        supplierId: supplier,
        purchaseDate: todayIST(),
        transportCost: toApiMoney(transportCost),
        idempotencyKey: key,
        items: filled.map((vegetable) => {
          const id = Number(vegetable.id)
          return {
            vegetableId: id,
            quantity: toApiQty(values[id].quantity),
            ratePerUnit: toApiMoney(rateOf(id)),
          }
        }),
      },
      {
        onSuccess: (purchase) => {
          setSaved({
            ids: filled.map((vegetable) => Number(vegetable.id)),
            // What the server really saved, also when it already had this delivery from an earlier try.
            total: formatMoney(purchase.totalCost),
            purchase: purchase.id,
          })
          setKey(newKey())
          try {
            localStorage.setItem(LAST_SUPPLIER, supplier)
          } catch {
            // Private window: it is only a help for next time.
          }
          clear()
          window.scrollTo({ top: 0 })
        },
      },
    )

  /** The same lines in the full form, for another date, a bill number or a note. */
  const prefill: PurchasePrefill = {
    supplierId: supplier ? Number(supplier) : null,
    transportCost: isTransportOk ? transport : undefined,
    items: filled.map((vegetable) => {
      const id = Number(vegetable.id)
      return {
        vegetableId: id,
        quantity: values[id].quantity,
        ratePerUnit: rateOf(id).gt(0) ? rateOf(id).toString() : '',
      }
    }),
  }

  const veg = picked ? (byId.get(picked.id) ?? null) : null
  const nextId = picked?.order[picked.order.indexOf(picked.id) + 1]
  const unit = veg ? translateUnit(veg.baseUnit, t) : ''
  const last = picked ? lastRate(picked.id) : undefined
  const set = (id: number, part: Partial<NewStock>) =>
    change((now) => {
      const before = now[id] as NewStock | undefined
      const next = { quantity: before?.quantity ?? '', rate: before?.rate ?? '', ...part }
      return next.quantity || next.rate ? { ...now, [id]: next } : without(now, [id])
    })

  return (
    <EntryLayout
      saved={
        saved && (
          <SavedNote
            title={t('quickEntry.stock.saved', { count: saved.ids.length, total: saved.total })}
            next={
              isOwner
                ? [
                    {
                      to: `/staff/quick-entry?for=prices&only=${saved.ids.join(',')}`,
                      label: t('quickEntry.stock.setPrices'),
                    },
                    {
                      to: `/staff/purchases/${saved.purchase}`,
                      label: t('quickEntry.stock.seePurchase'),
                    },
                  ]
                : [{ to: '/staff/stock', label: t('quickEntry.stock.seeStock') }]
            }
          />
        )
      }
      box={
        <EntryBox
          kind="stock"
          text={entry.text}
          reading={entry.reading}
          onChange={entry.change}
          onTake={entry.take}
          onAskAi={entry.askAi}
          isAsking={entry.isAsking}
          answer={entry.answer}
        >
          <OtherWays
            links={[
              ...(isOwner ? [{ to: '/staff/buy-list', label: t('nav.buyList') }] : []),
              {
                to: '/staff/purchases/new',
                label: t('quickEntry.stock.fullForm'),
                state: filled.length > 0 ? { buyListPrefill: prefill } : undefined,
              },
            ]}
          />
        </EntryBox>
      }
      board={
        <EntryBoard
          title={t('quickEntry.stock.board')}
          hint={t('quickEntry.stock.boardHint')}
          vegetables={vegetables}
          found={entry.found}
          onShowAll={() => entry.change('')}
          onPick={(id, order) => setPicked({ id, order })}
          tile={(vegetable) => {
            const id = Number(vegetable.id)
            const isNew = isFilled(id)
            const stock = formatQtyWithUnit(vegetable.stock, vegetable.baseUnit, t, 1)
            const amount = isNew && formatQtyWithUnit(values[id].quantity, vegetable.baseUnit, t)
            return {
              tag: isNew ? `+${amount}` : dec(vegetable.stock).gt(0) ? stock : '0',
              isNew,
              line: isNew
                ? rateOf(id).gt(0)
                  ? `${formatPrice(rateOf(id))} /${translateUnit(vegetable.baseUnit, t)}`
                  : t('quickEntry.stock.rateMissing')
                : undefined,
              label: isNew
                ? t('quickEntry.stock.came', { amount })
                : t('quickEntry.inStock', { amount: stock }),
            }
          }}
        />
      }
      check={
        <>
          <CheckList
            title={t('quickEntry.stock.check')}
            rows={rows}
            empty={t('quickEntry.stock.empty')}
            summary={
              <>
                {t('quickEntry.stock.count', { count: rows.length })}
                <span className="money-num block">{formatMoney(total)}</span>
              </>
            }
            onOpen={(id) => setPicked({ id, order: rows.map((row) => Number(row.vegetable.id)) })}
            onRemove={(id) => {
              change((now) => without(now, [id]))
              if (entry.reading.entries.some((one) => one.id === id)) entry.change('')
            }}
            onClear={clear}
            footer={
              <div className="space-y-3">
                <div className="grid grid-cols-[minmax(0,1fr)_7.5rem] gap-2">
                  <Field id="entry-supplier" label={t('quickEntry.stock.supplier')}>
                    <select
                      id="entry-supplier"
                      className={SELECT_CLASS}
                      value={supplier}
                      onChange={(event) => setChosen(event.target.value)}
                    >
                      <option value="">{t('quickEntry.stock.chooseSupplier')}</option>
                      {suppliers.data?.map((one) => (
                        <option key={one.id} value={String(one.id)}>
                          {one.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field id="entry-transport" label={t('quickEntry.stock.transport')}>
                    <Input
                      id="entry-transport"
                      inputMode="decimal"
                      placeholder="0"
                      value={transport}
                      aria-invalid={!isTransportOk}
                      onChange={(event) => setTransport(event.target.value.trim())}
                    />
                  </Field>
                </div>
                <dl>
                  <MoneyRow
                    label={t('quickEntry.stock.total')}
                    value={total.toString()}
                    className="font-bold"
                  />
                </dl>
                {create.isError && (
                  <FormMessage tone="error">{toApiError(create.error).message}</FormMessage>
                )}
                <Button
                  type="button"
                  size="lg"
                  className="h-auto min-h-12 w-full px-3 py-2 whitespace-normal"
                  loading={create.isPending}
                  disabled={missingRates > 0 || !supplier || !isTransportOk}
                  onClick={save}
                  data-testid="entry-save"
                >
                  {!create.isPending && <PackageCheck aria-hidden />}
                  {missingRates > 0
                    ? t('quickEntry.stock.ratesMissing', { count: missingRates })
                    : !supplier
                      ? t('quickEntry.stock.chooseSupplier')
                      : t('quickEntry.stock.save', { count: rows.length })}
                </Button>
              </div>
            }
          />
          <NumberPad
            vegetable={veg}
            facts={
              veg && (
                <>
                  {t('quickEntry.inStock', {
                    amount: formatQtyWithUnit(veg.stock, veg.baseUnit, t, 1),
                  })}
                  {last &&
                    ` · ${t('quickEntry.stock.lastRate', { rate: formatPrice(last.lastRate), date: fmtDate(last.lastDate) })}`}
                  {picked && isFilled(picked.id) && rateOf(picked.id).gt(0) && (
                    <b className="text-foreground block">{formatMoney(totalOf(picked.id))}</b>
                  )}
                </>
              )
            }
            fields={
              picked
                ? [
                    {
                      key: 'quantity',
                      label: t('quickEntry.stock.quantity'),
                      value: values[picked.id]?.quantity ?? '',
                      after: ` ${unit}`,
                      places: 3,
                      chips: QUANTITIES.map((value) => ({ value, label: value })),
                    },
                    {
                      key: 'rate',
                      label: t('quickEntry.stock.rate', { unit }),
                      value: values[picked.id]?.rate ?? '',
                      now: last && dec(last.lastRate).toString(),
                      before: '₹',
                      places: 2,
                      chips: [-2, -1, 1, 2].map((by) => ({
                        by,
                        label: by > 0 ? `+${by}` : `−${-by}`,
                      })),
                    },
                  ]
                : []
            }
            onChange={(field, value) => picked && set(picked.id, { [field]: value })}
            onRemove={
              picked && values[picked.id] ? () => change((now) => without(now, [picked.id])) : null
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
