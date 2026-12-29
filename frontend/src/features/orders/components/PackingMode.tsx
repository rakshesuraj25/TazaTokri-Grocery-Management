import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AlertTriangle, Check, PackageCheck, SkipForward, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { formatQtyWithUnit, translateUnit } from '@/lib/i18nFormatters'
import { dec, isValidDecimal, toApiQty } from '@/lib/money'
import { toApiError } from '@/lib/api'
import { byRound } from '../byRound'
import { usePackOrder } from '../hooks'
import { replacementOf, startWeights, weightsAfterChange } from '../replacements'
import type { OrderResponse } from '../types'
import { IfUnavailableNote, ReplaceItem } from './ReplaceItem'

interface PackingModeProps {
  /** Orders of one day; packing mode works through the CONFIRMED ones: the earliest round first, then the oldest. */
  orders: OrderResponse[]
  onClose: () => void
}

/**
 * Full-screen packing: one order at a time, a tick list with units and packed weights,
 * then "Packed, next order". Uses the same pack call and limits as the Pack dialog.
 */
export function PackingMode({ orders, onClose }: PackingModeProps) {
  const { t } = useTranslation()
  const packOrder = usePackOrder()

  // The queue is fixed when packing mode opens, so orders don't jump around while packing.
  const [queue] = useState(() =>
    orders
      .filter((o) => o.status === 'CONFIRMED')
      .sort((a, b) => byRound(a, b) || String(a.createdAt).localeCompare(String(b.createdAt)))
      .map((o) => String(o.id)),
  )
  const [finished, setFinished] = useState<Set<string>>(new Set())
  const [ticked, setTicked] = useState<Set<string>>(new Set())
  const [weights, setWeights] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  // An order whose item was replaced here, until the refreshed list arrives.
  const [changed, setChanged] = useState<OrderResponse | null>(null)

  const byId = useMemo(() => new Map(orders.map((o) => [String(o.id), o])), [orders])
  const remaining = queue.filter((id) => !finished.has(id) && byId.get(id)?.status === 'CONFIRMED')
  const listed = remaining.length > 0 ? byId.get(remaining[0]) : undefined
  const order = listed && changed?.id === listed.id ? changed : listed
  const position = queue.length - remaining.length + 1

  useEffect(() => {
    if (!order) return
    setWeights(startWeights(order))
    setTicked(new Set())
    setError(null)
  }, [order?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [onClose])

  const allTicked = order
    ? order.items.every((i) => ticked.has(String(i.vegetableId)) || replacementOf(order, i))
    : false
  const weightsValid = order
    ? order.items.every((i) => {
        const v = weights[String(i.vegetableId)] ?? ''
        return isValidDecimal(v, 3) && dec(v).gte(0)
      })
    : false

  const toggle = (key: string) =>
    setTicked((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })

  const markFinished = (id: string) => setFinished((prev) => new Set(prev).add(id))

  const handlePacked = () => {
    if (!order || !allTicked || !weightsValid) return
    setError(null)
    const id = String(order.id)
    packOrder.mutate(
      {
        id: order.id,
        body: {
          items: order.items.map((i) => ({
            vegetableId: i.vegetableId,
            actualQuantity: toApiQty(weights[String(i.vegetableId)] ?? i.quantity),
          })),
        },
      },
      {
        onSuccess: () => {
          toast.success(t('orders.status.PACKED'))
          markFinished(id)
        },
        onError: (err) => setError(toApiError(err).message),
      },
    )
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('staff.packing.title')}
      data-testid="packing-mode"
      className="bg-background fixed inset-0 z-50 flex flex-col"
    >
      <header className="border-border flex items-center gap-3 border-b px-4 py-3">
        <PackageCheck className="text-primary size-5" aria-hidden />
        <h2 className="font-display text-lg font-semibold">{t('staff.packing.title')}</h2>
        {order && (
          <span className="text-muted-foreground text-sm">
            {t('staff.packing.progress', { current: position, total: queue.length })}
          </span>
        )}
        <Button variant="outline" size="sm" className="ml-auto" onClick={onClose}>
          <X className="size-4" aria-hidden />
          {t('staff.packing.exit')}
        </Button>
      </header>

      {!order ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
          <Check className="text-primary size-12" aria-hidden />
          <p className="font-display text-xl font-semibold">
            {queue.length === 0 ? t('staff.packing.noOrders') : t('staff.packing.allDone')}
          </p>
          <Button onClick={onClose}>{t('staff.packing.exit')}</Button>
        </div>
      ) : (
        <>
          <div className="flex-1 overflow-y-auto px-4 py-4">
            <div className="mx-auto max-w-2xl space-y-4">
              <div>
                <p className="font-display text-3xl font-bold">
                  {order.dailyToken ? order.dailyToken : `#${order.id}`}
                </p>
                <p className="text-muted-foreground text-sm">
                  #{order.id} · {order.deliveryAddress}, {order.deliveryPincode}
                </p>
                {order.deliveryInstructions && (
                  <p className="bg-warning/10 text-warning mt-2 rounded-md px-3 py-2 text-sm font-medium">
                    {order.deliveryInstructions}
                  </p>
                )}
              </div>

              <IfUnavailableNote order={order} />

              {error && (
                <p role="alert" className="bg-tomato-light text-tomato rounded-md p-3 text-sm">
                  {error}
                </p>
              )}

              <ul className="space-y-2">
                {order.items.map((item) => {
                  const key = String(item.vegetableId)
                  const replaced = Boolean(replacementOf(order, item))
                  const done = replaced || ticked.has(key)
                  const val = weights[key] ?? String(item.quantity)
                  const over = isValidDecimal(val, 3) && dec(val).gt(dec(item.quantity).mul(1.2))
                  return (
                    <li
                      key={key}
                      data-testid={`packing-item-${key}`}
                      className={`flex flex-wrap items-center gap-3 rounded-lg border p-3 ${
                        done ? 'border-primary bg-primary/[0.05]' : 'bg-card'
                      }`}
                    >
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={done}
                        disabled={replaced}
                        onClick={() => toggle(key)}
                        className="flex min-h-11 min-w-0 flex-1 basis-full items-center gap-3 text-left sm:basis-0"
                      >
                        <span
                          aria-hidden
                          className={`flex size-7 shrink-0 items-center justify-center rounded-md border-2 ${
                            done
                              ? 'border-primary bg-primary text-primary-foreground'
                              : 'border-border'
                          }`}
                        >
                          {done && <Check className="size-4" />}
                        </span>
                        <span className="min-w-0">
                          <span className="block text-base font-semibold break-words">
                            {item.vegetableName}
                          </span>
                          <span className="text-muted-foreground text-sm">
                            {formatQtyWithUnit(item.quantity, item.baseUnit, t)}
                          </span>
                        </span>
                      </button>
                      <label className="ml-10 flex items-center gap-2 text-xs sm:ml-0">
                        <span className="text-muted-foreground">{t('staff.orders.actualQty')}</span>
                        <Input
                          type="number"
                          inputMode="decimal"
                          step="0.05"
                          min="0"
                          value={val}
                          disabled={replaced}
                          onChange={(e) =>
                            setWeights((prev) => ({ ...prev, [key]: e.target.value }))
                          }
                          className="h-11 w-28 font-mono"
                        />
                        {item.baseUnit && (
                          <span className="text-muted-foreground w-8">
                            {translateUnit(item.baseUnit, t)}
                          </span>
                        )}
                      </label>
                      {over && (
                        <p className="text-warning flex w-full items-center gap-1 text-xs font-medium">
                          <AlertTriangle className="size-3.5" aria-hidden />
                          {t('staff.orders.overLimit')}
                        </p>
                      )}
                      <ReplaceItem
                        order={order}
                        item={item}
                        onChanged={(updated) => {
                          setChanged(updated)
                          setWeights((prev) => weightsAfterChange(prev, updated, item.vegetableId))
                        }}
                      />
                    </li>
                  )
                })}
              </ul>
            </div>
          </div>

          <footer className="border-border bg-card border-t py-3 pr-20 pl-4 sm:px-4">
            <div className="mx-auto flex max-w-2xl items-center gap-2">
              <Button
                variant="outline"
                onClick={() => markFinished(String(order.id))}
                disabled={packOrder.isPending}
              >
                <SkipForward className="size-4" aria-hidden />
                {t('staff.packing.skip')}
              </Button>
              <span className="text-muted-foreground ml-auto hidden text-xs sm:inline">
                {!allTicked ? t('staff.packing.tickAll') : ''}
              </span>
              <Button
                size="lg"
                className="ml-auto sm:ml-0"
                onClick={handlePacked}
                disabled={!allTicked || !weightsValid}
                loading={packOrder.isPending}
                data-testid="packing-next"
              >
                <PackageCheck className="size-4" aria-hidden />
                {t('staff.packing.packedNext')}
              </Button>
            </div>
          </footer>
        </>
      )}
    </div>
  )
}
