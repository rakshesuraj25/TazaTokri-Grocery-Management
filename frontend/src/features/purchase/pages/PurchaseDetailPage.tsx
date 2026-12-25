import { useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Ban, Receipt } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { DataTable } from '@/components/DataTable'
import { ErrorState } from '@/components/EmptyState'
import { PageShell } from '@/components/layout/PageShell'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { PageHeader } from '@/components/PageHeader'
import { Panel } from '@/components/Panel'
import { ListSkeleton } from '@/components/Skeletons'
import { VegetableImage } from '@/components/VegetableImage'
import { useVegetableName } from '@/hooks/useVegetableName'
import { toApiError } from '@/lib/api'
import { fmtDate } from '@/lib/dates'
import { translateUnit } from '@/lib/i18nFormatters'
import { formatQty } from '@/lib/money'
import { PurchaseStatusBadge } from '../components/PurchaseStatusBadge'
import { useCancelPurchase, usePurchase } from '../hooks'

export default function PurchaseDetailPage() {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const { id } = useParams<{ id: string }>()
  const purchase = usePurchase(id)
  const cancelPurchase = useCancelPurchase()
  const [cancelReason, setCancelReason] = useState('')
  const [showCancel, setShowCancel] = useState(false)

  if (purchase.isLoading) {
    return (
      <PageShell>
        <ListSkeleton rows={5} />
      </PageShell>
    )
  }

  if (purchase.isError || !purchase.data) {
    return <ErrorState onRetry={() => void purchase.refetch()} />
  }

  const p = purchase.data
  const canCancel = p.status !== 'CANCELLED' && Number(p.paidAmount ?? 0) === 0

  async function handleCancel() {
    try {
      await cancelPurchase.mutateAsync({ id: p.id, reason: cancelReason.trim() || undefined })
      toast.success(t('staff.purchase.cancelledReversed'))
      setShowCancel(false)
    } catch (err) {
      toast.error(toApiError(err).message)
    }
  }

  return (
    <PageShell>
      <PageHeader
        title={t('staff.purchase.purchaseDetail', { id: p.id })}
        subtitle={`${p.supplierName} · ${fmtDate(p.purchaseDate)}`}
        breadcrumbs={[
          { label: t('staff.purchase.purchasesTitle'), to: '/staff/purchases' },
          { label: `#${p.id}` },
        ]}
        actions={
          <>
            <PurchaseStatusBadge purchase={p} />
            {canCancel && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-tomato"
                aria-expanded={showCancel}
                onClick={() => setShowCancel((v) => !v)}
              >
                <Ban aria-hidden /> {t('purchases.cancelBtn')}
              </Button>
            )}
          </>
        }
      />

      {showCancel && (
        <Card className="border-destructive/40 space-y-3 p-4">
          <p className="text-sm font-semibold">{t('purchases.cancelConfirmPrompt')}</p>
          <div className="flex flex-wrap gap-2">
            <Input
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              aria-label={t('purchases.cancelReasonPlaceholder')}
              placeholder={t('purchases.cancelReasonPlaceholder')}
              className="min-w-48 flex-1"
            />
            <Button
              type="button"
              variant="destructive"
              loading={cancelPurchase.isPending}
              onClick={handleCancel}
            >
              {t('purchases.confirmCancelBtn')}
            </Button>
          </div>
        </Card>
      )}

      {p.status === 'CANCELLED' && p.cancelReason && (
        <Card className="border-destructive/30 text-tomato p-3 text-sm">
          {t('purchases.cancelledReason', { reason: p.cancelReason })}
        </Card>
      )}

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <DataTable stacked aria-label={t('staff.purchase.items')}>
          <thead>
            <tr>
              <th className="text-left">{t('staff.purchase.vegetable')}</th>
              <th className="text-right">{t('staff.stock.quantity')}</th>
              <th className="text-right">{t('purchases.rate')}</th>
              <th className="text-right">{t('staff.purchase.transportShare')}</th>
              <th className="text-right">{t('staff.purchase.landedCost')}</th>
              <th className="text-right">{t('staff.purchase.lineCost')}</th>
            </tr>
          </thead>
          <tbody>
            {p.items.map((item) => (
              <tr key={String(item.vegetableId)}>
                <td>
                  <div className="flex min-w-0 items-center gap-2.5">
                    <VegetableImage nameEn={item.vegetableName} size="xs" />
                    <span className="min-w-0 font-semibold break-words">
                      {name({ nameEn: item.vegetableName })}
                    </span>
                  </div>
                </td>
                <td
                  data-label={t('staff.stock.quantity')}
                  className="money-num text-right whitespace-nowrap"
                >
                  {formatQty(item.quantity)} {item.unit ? translateUnit(item.unit, t) : ''}
                </td>
                <td data-label={t('purchases.rate')} className="text-right">
                  <MoneyDisplay value={item.ratePerUnit} />
                </td>
                <td data-label={t('staff.purchase.transportShare')} className="text-right">
                  <MoneyDisplay value={item.transportShare} />
                </td>
                <td data-label={t('staff.purchase.landedCost')} className="text-right">
                  <MoneyDisplay value={item.landedCostPerUnit} />
                </td>
                <td data-main="" className="text-right font-bold">
                  <MoneyDisplay value={item.lineCost} />
                </td>
              </tr>
            ))}
          </tbody>
        </DataTable>

        <Panel
          title={t('purchases.summary')}
          icon={<Receipt className="text-primary" aria-hidden />}
        >
          <dl className="divide-border/70 divide-y text-sm">
            <Line label={t('staff.purchase.supplier')}>
              <Link
                to={`/staff/suppliers/${p.supplierId}`}
                className="text-primary font-semibold hover:underline"
              >
                {p.supplierName}
              </Link>
            </Line>
            <Line label={t('staff.purchase.purchaseDate')}>{fmtDate(p.purchaseDate)}</Line>
            {p.invoiceNumber && <Line label={t('purchases.invoice')}>{p.invoiceNumber}</Line>}
            <Line label={t('purchases.transport')}>
              <MoneyDisplay value={p.transportCost} />
            </Line>
            <Line label={t('staff.purchase.totalCost')}>
              <MoneyDisplay value={p.totalCost} className="text-primary text-lg font-bold" />
            </Line>
            {p.paidAmount !== undefined && (
              <>
                <Line label={t('suppliers.paidLabel')}>
                  <MoneyDisplay value={p.paidAmount} className="font-semibold" />
                </Line>
                <Line label={t('suppliers.outstandingLabel')}>
                  <MoneyDisplay
                    value={p.outstandingAmount ?? 0}
                    className={
                      Number(p.outstandingAmount ?? 0) > 0
                        ? 'text-tomato font-bold'
                        : 'font-semibold'
                    }
                  />
                </Line>
              </>
            )}
          </dl>
          {p.note && (
            <p className="bg-surface-subtle rounded-lg px-3 py-2 text-sm break-words">{p.note}</p>
          )}
        </Panel>
      </div>
    </PageShell>
  )
}

function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right break-words">{children}</dd>
    </div>
  )
}
