import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AlertTriangle, CloudUpload, WifiOff } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { useAuthStore } from '@/features/auth/store'
import type { StaffCatalogItem } from '@/features/catalog/types'
import { useOnline } from '@/hooks/useOnline'
import { useVegetableName } from '@/hooks/useVegetableName'
import { fmtDayMonth, fmtTime } from '@/lib/dates'
import { formatQty, sumMoney } from '@/lib/money'
import { cn } from '@/lib/utils'
import { removeOfflineBill, shortLines, useOfflineBills, type OfflineBill } from '../offlineBills'
import { useSendBills } from '../useSendOfflineBills'

/** The line above the counter: no internet, or bills that still have to reach the server. */
export function OfflineBills({ catalog }: { catalog: StaffCatalogItem[] }) {
  const { t } = useTranslation()
  const online = useOnline()
  const bills = useOfflineBills()
  const send = useSendBills()
  const [open, setOpen] = useState(false)
  const [sending, setSending] = useState(false)

  if (online && bills.length === 0) return null

  const needHelp = bills.filter((b) => b.problem).length
  const sendAll = async () => {
    setSending(true)
    try {
      await send(bills.map((b) => b.clientRef))
    } finally {
      setSending(false)
    }
  }

  return (
    <>
      <div
        role="status"
        data-testid="offline-bills"
        className={cn(
          'flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border p-3 text-sm',
          needHelp > 0
            ? 'border-destructive/40 bg-destructive/5'
            : 'border-warning/40 bg-warning/10',
        )}
      >
        {needHelp > 0 ? (
          <AlertTriangle className="text-destructive size-5 shrink-0" aria-hidden />
        ) : online ? (
          <CloudUpload className="size-5 shrink-0" aria-hidden />
        ) : (
          <WifiOff className="size-5 shrink-0" aria-hidden />
        )}
        <div className="min-w-0 flex-1 basis-48">
          {!online && <p className="font-semibold">{t('staff.offline.noInternet')}</p>}
          {bills.length > 0 && (
            <p>
              {t('staff.offline.waiting', { count: bills.length })}{' '}
              <MoneyDisplay
                value={sumMoney(bills.map((b) => b.total)).toFixed(2)}
                className="font-bold"
              />
              {needHelp > 0 && <> · {t('staff.offline.needHelp', { count: needHelp })}</>}
            </p>
          )}
        </div>
        {bills.length > 0 && (
          <Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)}>
            {t('staff.offline.see')}
          </Button>
        )}
      </div>

      <Dialog open={open && bills.length > 0} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t('staff.offline.title')}</DialogTitle>
            <DialogDescription>{t('staff.offline.explain')}</DialogDescription>
          </DialogHeader>
          <ul className="divide-border divide-y">
            {bills.map((bill) => (
              <WaitingBill key={bill.clientRef} bill={bill} catalog={catalog} online={online} />
            ))}
          </ul>
          <Button type="button" onClick={() => void sendAll()} disabled={!online} loading={sending}>
            {t('staff.offline.sendAll')}
          </Button>
        </DialogContent>
      </Dialog>
    </>
  )
}

function WaitingBill({
  bill,
  catalog,
  online,
}: {
  bill: OfflineBill
  catalog: StaffCatalogItem[]
  online: boolean
}) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const user = useAuthStore((s) => s.user)
  const isOwner = Boolean(user?.roles.includes('OWNER'))
  const send = useSendBills()
  const [sureToRemove, setSureToRemove] = useState(false)
  const code = bill.problem?.code
  const short = code === 'OFFLINE_STOCK_SHORT' ? shortLines(bill, catalog) : []

  const reason =
    code === 'OFFLINE_STOCK_SHORT'
      ? t('staff.offline.stockShort')
      : code === 'OFFLINE_DAY_CLOSED'
        ? t('staff.offline.dayClosed')
        : code === 'OFFLINE_PRICE_UNKNOWN'
          ? t('staff.offline.priceUnknown')
          : bill.problem?.message

  return (
    <li className="space-y-2 py-3" data-testid="offline-bill">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 text-sm">
          <p className="font-semibold">
            {fmtDayMonth(bill.soldAt)}, {fmtTime(bill.soldAt)}
            {bill.userId !== (user?.userId ?? null) && bill.soldBy && (
              <span className="text-muted-foreground font-normal"> · {bill.soldBy}</span>
            )}
          </p>
          <p className="text-muted-foreground break-words">
            {bill.items
              .map((i) => `${name(i)} ${formatQty(i.quantity)} ${t(`units.${i.baseUnit}`)}`)
              .join(', ')}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <MoneyDisplay value={bill.total} className="font-bold" />
          <div>
            <Badge variant="secondary">
              {t(bill.paymentMethod === 'UPI' ? 'staff.sale.upi' : 'staff.sale.cash')}
            </Badge>
          </div>
        </div>
      </div>

      {bill.problem && (
        <div className="border-destructive/30 bg-destructive/5 space-y-1 rounded-lg border p-2.5 text-sm">
          <p className="font-medium">{reason}</p>
          {short.map(({ line, has }) => (
            <p key={line.vegetableId}>
              {t('staff.offline.shortLine', {
                name: name(line),
                sold: formatQty(line.quantity),
                has: formatQty(has),
                unit: t(`units.${line.baseUnit}`),
              })}
            </p>
          ))}
        </div>
      )}

      {bill.problem && (
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!online}
            onClick={() => void send([bill.clientRef])}
          >
            {t('staff.offline.tryAgain')}
          </Button>
          {isOwner && code === 'OFFLINE_DAY_CLOSED' && (
            <Button
              type="button"
              size="sm"
              disabled={!online}
              onClick={() => void send([bill.clientRef], { today: true })}
            >
              {t('staff.offline.countToday')}
            </Button>
          )}
          {isOwner && !sureToRemove && (
            <Button type="button" size="sm" variant="ghost" onClick={() => setSureToRemove(true)}>
              {t('staff.offline.remove')}
            </Button>
          )}
        </div>
      )}
      {sureToRemove && (
        <div className="space-y-2 text-sm">
          <p>{t('staff.offline.removeSure')}</p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="destructive"
              onClick={() => removeOfflineBill(bill.clientRef)}
            >
              {t('staff.offline.removeYes')}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setSureToRemove(false)}
            >
              {t('common.cancel')}
            </Button>
          </div>
        </div>
      )}
    </li>
  )
}
