import { Fragment, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Banknote, Calculator, Minus, Plus, QrCode, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { VegetableImage } from '@/components/VegetableImage'
import { useVegetableName } from '@/hooks/useVegetableName'
import {
  addMoney,
  dec,
  formatMoney,
  formatQty,
  mulMoney,
  subMoney,
  sumMoney,
  toApiQty,
} from '@/lib/money'
import type { StaffCatalogItem } from '@/features/catalog/types'
import { buildUpiString } from '../quickSaleHelpers'
import type { SalePaymentMethod } from '../types'

export interface BillLine {
  item: StaffCatalogItem
  /** Base-unit quantity string (up to 3 decimals) */
  quantity: string
}

interface QuickSaleBillProps {
  lines: BillLine[]
  paymentMethod: SalePaymentMethod
  onPaymentMethodChange: (method: SalePaymentMethod) => void
  onChangeQuantity: (vegId: string | number, nextQty: string) => void
  onOpenKeypad?: (item: StaffCatalogItem, currentQty: string) => void
  onRemoveLine: (vegId: string | number) => void
  onClear: () => void
  onSubmit: () => void
  isSubmitting: boolean
  errorMessage?: string | null
}

export function QuickSaleBill({
  lines,
  paymentMethod,
  onPaymentMethodChange,
  onChangeQuantity,
  onOpenKeypad,
  onRemoveLine,
  onClear,
  onSubmit,
  isSubmitting,
  errorMessage,
}: QuickSaleBillProps) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const [cashTendered, setCashTendered] = useState<number | null>(null)

  // Display-only estimate (server prices the real sale on submit)
  const estimatedTotal = sumMoney(lines.map((l) => mulMoney(l.item.pricePerUnit ?? 0, l.quantity)))
  const hasInvalidQty = lines.some((l) => !dec(l.quantity).gt(0))
  const hasOverStock = lines.some((l) => dec(l.quantity).gt(dec(l.item.stock)))
  const hasUnavailable = lines.some((l) => !l.item.available)
  const canSubmit =
    lines.length > 0 && !hasInvalidQty && !hasOverStock && !hasUnavailable && !isSubmitting

  const stepQty = (line: BillLine, delta: number) => {
    const step = line.item.baseUnit === 'KG' ? 0.25 : 1
    const next = addMoney(line.quantity, delta * step)
    if (next.lte(0)) {
      onRemoveLine(line.item.id)
    } else {
      onChangeQuantity(line.item.id, toApiQty(next))
    }
  }

  return (
    // On a PC the card around the bill has a limited height: only the list of items scrolls, so the total
    // and the Save button are always in view.
    <div className="flex min-h-0 flex-col gap-3 [&>*]:shrink-0">
      <div className="flex min-h-9 items-center justify-between">
        <h2 className="font-display text-lg font-bold">
          {t('staff.sale.cart')} ({lines.length})
        </h2>
        {lines.length > 0 && (
          <Button variant="ghost" size="sm" onClick={onClear} disabled={isSubmitting}>
            <Trash2 className="size-4" />
            {t('staff.sale.clearBill')}
          </Button>
        )}
      </div>

      {errorMessage && (
        <div
          role="alert"
          aria-live="assertive"
          className="bg-tomato-light text-tomato rounded-lg p-3 text-sm font-medium"
        >
          {errorMessage}
        </div>
      )}

      {lines.length === 0 ? (
        <div className="text-muted-foreground rounded-xl border border-dashed px-4 py-6 text-center text-sm">
          <p>{t('staff.sale.tapToAdd')}</p>
          <ShortcutHelp />
        </div>
      ) : (
        <ul className="divide-border min-h-24 !shrink divide-y overflow-y-auto overscroll-contain rounded-xl border">
          {lines.map((line) => {
            const unitLabel = t(`units.${line.item.baseUnit}`, {
              defaultValue: line.item.baseUnit,
            })
            const lineEst = mulMoney(line.item.pricePerUnit ?? 0, line.quantity)
            const overStock = dec(line.quantity).gt(dec(line.item.stock))

            return (
              <li
                key={String(line.item.id)}
                className={`flex flex-col gap-2 p-3 ${overStock || !line.item.available ? 'bg-destructive/5' : ''}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <VegetableImage
                      nameEn={line.item.nameEn}
                      imageUrl={line.item.imageUrl}
                      category={line.item.category}
                      alt={name(line.item)}
                      size="xs"
                    />
                    <div className="min-w-0">
                      <p className="font-display text-sm leading-snug font-bold break-words">
                        {name(line.item)}
                      </p>
                      <p className="text-muted-foreground text-xs">
                        <MoneyDisplay value={line.item.pricePerUnit ?? 0} /> / {unitLabel}
                      </p>
                    </div>
                  </div>
                  <div className="-my-1.5 -mr-2 flex shrink-0 items-center">
                    <MoneyDisplay
                      value={lineEst.toFixed(2)}
                      className="font-display text-sm font-bold"
                    />
                    <button
                      type="button"
                      onClick={() => onRemoveLine(line.item.id)}
                      aria-label={t('common.delete')}
                      className="touch-target text-muted-foreground hover:text-destructive inline-flex items-center justify-center rounded-lg"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </div>

                {/* The number gives way, so that every button fits beside it on a small laptop too. */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => stepQty(line, -1)}
                    aria-label={t('staff.sale.decreaseQtyAria')}
                    className="touch-target bg-secondary text-secondary-foreground inline-flex shrink-0 items-center justify-center rounded-lg"
                  >
                    <Minus className="size-4" />
                  </button>
                  <Input
                    type="number"
                    inputMode="decimal"
                    step={line.item.baseUnit === 'KG' ? '0.05' : '1'}
                    min="0.001"
                    value={line.quantity}
                    aria-label={`${name(line.item)} ${t('staff.sale.quantity')}`}
                    onChange={(e) => onChangeQuantity(line.item.id, e.target.value)}
                    className="h-11 max-w-32 min-w-0 flex-1 px-1 text-center font-mono text-sm"
                  />
                  <span className="text-muted-foreground text-xs font-medium">{unitLabel}</span>
                  <button
                    type="button"
                    onClick={() => stepQty(line, 1)}
                    aria-label={t('staff.sale.increaseQtyAria')}
                    className="touch-target bg-secondary text-secondary-foreground inline-flex shrink-0 items-center justify-center rounded-lg"
                  >
                    <Plus className="size-4" />
                  </button>
                  {onOpenKeypad && (
                    <button
                      type="button"
                      onClick={() => onOpenKeypad(line.item, line.quantity)}
                      aria-label={t('staff.sale.exactWeight', {
                        defaultValue: 'Exact weight keypad',
                      })}
                      className="touch-target bg-secondary text-secondary-foreground inline-flex shrink-0 items-center justify-center rounded-lg"
                    >
                      <Calculator className="size-4" />
                    </button>
                  )}
                </div>

                {!line.item.available && (
                  <p className="text-destructive text-xs font-medium" role="alert">
                    {t('staff.sale.removeUnavailable')}
                  </p>
                )}
                {overStock && (
                  <p className="text-destructive text-xs font-medium" role="alert">
                    {t('staff.sale.exceedsStock', {
                      stock: formatQty(line.item.stock),
                      unit: unitLabel,
                    })}
                  </p>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {/* Payment method selector */}
      <div
        className="grid grid-cols-2 gap-2"
        role="radiogroup"
        aria-label={t('staff.sale.paymentMethod')}
      >
        {(['CASH', 'UPI'] as const).map((method) => {
          const active = paymentMethod === method
          return (
            <button
              key={method}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onPaymentMethodChange(method)}
              className={`touch-target flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-bold transition-colors ${
                active
                  ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                  : 'bg-card text-foreground hover:bg-secondary'
              }`}
            >
              {method === 'CASH' ? <Banknote className="size-4" /> : <QrCode className="size-4" />}
              {method === 'CASH' ? t('staff.sale.cash') : t('staff.sale.upi')}
            </button>
          )
        })}
      </div>

      {paymentMethod === 'UPI' && (
        <div className="bg-secondary/50 space-y-1 rounded-xl border p-3 text-xs">
          <p className="font-semibold">
            {t('staff.sale.upiScanNotice', {
              defaultValue: 'Customer scans, then staff confirm payment received',
            })}
          </p>
          {import.meta.env.VITE_SHOP_UPI_ID ? (
            <>
              <p className="font-mono text-xs break-all">
                UPI ID: {import.meta.env.VITE_SHOP_UPI_ID}
              </p>
              <p className="text-muted-foreground font-mono text-[11px] break-all">
                {buildUpiString({
                  upiId: import.meta.env.VITE_SHOP_UPI_ID,
                  payeeName: 'TazaTokri',
                  amount: estimatedTotal.toFixed(2),
                })}
              </p>
            </>
          ) : (
            <p className="text-muted-foreground">{t('staff.sale.upiIdNotConfigured')}</p>
          )}
        </div>
      )}

      {paymentMethod === 'CASH' && estimatedTotal.gt(0) && (
        <div className="bg-surface-subtle/80 border-border/80 space-y-2 rounded-xl border p-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-1">
            <span className="text-muted-foreground font-semibold">
              {t('staff.sale.quickTender', { defaultValue: 'Quick cash tender' })}
            </span>
            {cashTendered !== null && dec(cashTendered).gte(estimatedTotal) && (
              <span className="text-primary font-bold">
                {t('staff.sale.changeDue', { defaultValue: 'Change' })}:{' '}
                {formatMoney(subMoney(cashTendered, estimatedTotal))}
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setCashTendered(estimatedTotal.toNumber())}
              className="border-border bg-card hover:bg-secondary min-h-9 rounded-lg border px-2.5 font-semibold pointer-coarse:min-h-11"
            >
              {t('staff.sale.exactCash')}
            </button>
            {[100, 200, 500, 1000]
              .filter((amt) => dec(amt).gte(estimatedTotal))
              .map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setCashTendered(amt)}
                  className={`min-h-9 rounded-lg border px-2.5 font-semibold pointer-coarse:min-h-11 ${
                    cashTendered === amt
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-card hover:bg-secondary'
                  }`}
                >
                  ₹{amt}
                </button>
              ))}
          </div>
        </div>
      )}

      {/* Live estimated total + submit */}
      <div
        aria-live="polite"
        className="bg-secondary/60 flex items-center justify-between rounded-xl px-4 py-3"
      >
        <span className="text-sm font-semibold">{t('staff.sale.totalEstimate')}</span>
        <MoneyDisplay
          value={estimatedTotal.toFixed(2)}
          className="font-display text-primary text-xl font-extrabold"
        />
      </div>

      <Button
        data-testid="quick-sale-submit"
        type="button"
        size="xl"
        className="w-full"
        disabled={!canSubmit}
        loading={isSubmitting}
        onClick={onSubmit}
      >
        {isSubmitting
          ? t('common.saving', { defaultValue: 'Saving...' })
          : t('staff.sale.saveSale')}
      </Button>
      {hasOverStock && lines.length > 0 && (
        <p className="text-destructive text-center text-xs font-medium">
          {t('staff.sale.reduceOverStock', {
            defaultValue: 'Reduce quantities above available stock to save sale.',
          })}
        </p>
      )}
    </div>
  )
}

/** The keyboard keys of the sale page, shown while there is still room for them; hidden on touch screens. */
function ShortcutHelp() {
  const { t } = useTranslation()
  const keys = [
    ['/', 'search'],
    ['↑↓', 'select'],
    ['Enter', 'add'],
    ['Esc', 'clear'],
    ['Ctrl+Enter', 'payment'],
  ] as const
  return (
    <dl
      aria-label={t('staff.sale.shortcuts.title')}
      className="mt-4 grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-1.5 border-t pt-4 text-left text-xs pointer-coarse:hidden"
    >
      {keys.map(([key, action]) => (
        <Fragment key={key}>
          <dt>
            <kbd className="border-border bg-surface-subtle rounded border px-1.5 py-0.5 font-sans">
              {key}
            </kbd>
          </dt>
          <dd>{t(`staff.sale.shortcuts.${action}`)}</dd>
        </Fragment>
      ))}
    </dl>
  )
}
