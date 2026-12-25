import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AlertTriangle } from 'lucide-react'
import { toast } from 'sonner'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FormMessage } from '@/components/FormMessage'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { VegetableImage } from '@/components/VegetableImage'
import { useVegetableName } from '@/hooks/useVegetableName'
import { formatQtyWithUnit, translateUnit } from '@/lib/i18nFormatters'
import { addMoney, dec, isValidDecimal, mulMoney, sumMoney, toApiQty } from '@/lib/money'
import { toApiError } from '@/lib/api'
import { usePackOrder } from '../hooks'
import type { OrderResponse } from '../types'

interface PackOrderDialogProps {
  order: OrderResponse | null
  onClose: () => void
}

export function PackOrderDialog({ order, onClose }: PackOrderDialogProps) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const packOrder = usePackOrder()
  const [weights, setWeights] = useState<Record<string, string>>({})
  const [serverError, setServerError] = useState<string | null>(null)

  useEffect(() => {
    if (order) {
      const initial: Record<string, string> = {}
      for (const item of order.items) {
        initial[String(item.vegetableId)] = String(item.actualQuantity ?? item.quantity)
      }
      setWeights(initial)
      setServerError(null)
    }
  }, [order])

  const handleSave = () => {
    if (!order) return
    setServerError(null)
    const items = order.items.map((i) => ({
      vegetableId: i.vegetableId,
      actualQuantity: toApiQty(weights[String(i.vegetableId)] ?? i.quantity),
    }))
    packOrder.mutate(
      { id: order.id, body: { items } },
      {
        onSuccess: () => {
          toast.success(t('orders.status.PACKED'))
          onClose()
        },
        onError: (err) => setServerError(toApiError(err).message),
      },
    )
  }

  return (
    <Dialog open={Boolean(order)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        {order && (
          <>
            <DialogHeader>
              <DialogTitle>
                {t('staff.orders.pack')} — #{order.id}
              </DialogTitle>
            </DialogHeader>

            <ul className="space-y-2">
              {order.items.map((item) => {
                const key = String(item.vegetableId)
                const val = weights[key] ?? String(item.quantity)
                const ordered = dec(item.quantity)
                const entered = isValidDecimal(val, 3) ? dec(val) : ordered
                const overLimit = entered.gt(ordered.mul(1.2))

                return (
                  <li
                    key={key}
                    className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border p-2.5"
                  >
                    <VegetableImage nameEn={item.vegetableName} alt="" size="sm" />
                    <div className="min-w-0 flex-1 basis-32">
                      <p className="leading-snug font-semibold break-words">
                        {name({ nameEn: item.vegetableName })}
                      </p>
                      <p className="text-muted-foreground text-sm">
                        {t('staff.orders.orderedQty')}:{' '}
                        {formatQtyWithUnit(item.quantity, item.baseUnit, t)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 max-sm:w-full">
                      <Label htmlFor={`pack-${key}`} className="max-sm:flex-1">
                        {t('staff.orders.actualQty')}
                      </Label>
                      <Input
                        id={`pack-${key}`}
                        type="number"
                        inputMode="decimal"
                        step="0.05"
                        min="0"
                        value={val}
                        onChange={(e) => setWeights((prev) => ({ ...prev, [key]: e.target.value }))}
                        className="money-num w-28 text-right"
                      />
                      <span className="text-muted-foreground w-10 text-sm">
                        {item.baseUnit && translateUnit(item.baseUnit, t)}
                      </span>
                    </div>
                    {overLimit && (
                      <p className="text-warning flex basis-full items-center gap-1.5 text-sm font-medium">
                        <AlertTriangle className="size-4 shrink-0" aria-hidden />
                        {t('staff.orders.overLimit')}
                      </p>
                    )}
                  </li>
                )
              })}
            </ul>

            <div className="bg-secondary/60 flex items-center justify-between gap-3 rounded-lg px-3.5 py-2.5 text-sm">
              <span className="font-medium">{t('staff.orders.packedBillEstimate')}</span>
              <MoneyDisplay
                value={addMoney(
                  sumMoney(
                    order.items.map((item) => {
                      const raw = weights[String(item.vegetableId)] ?? String(item.quantity)
                      return mulMoney(item.unitPrice, isValidDecimal(raw, 3) ? raw : item.quantity)
                    }),
                  ),
                  order.deliveryFee,
                ).toFixed(2)}
                className="font-display text-primary font-bold"
              />
            </div>

            {serverError && <FormMessage tone="error">{serverError}</FormMessage>}

            <DialogFooter sticky>
              <Button variant="outline" onClick={onClose}>
                {t('common.cancel')}
              </Button>
              <Button onClick={handleSave} loading={packOrder.isPending}>
                {t('staff.orders.pack')}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
