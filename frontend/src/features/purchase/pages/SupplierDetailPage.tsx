import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router-dom'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from '@/lib/zod'
import {
  CalendarDays,
  IndianRupee,
  MapPin,
  Pencil,
  Phone,
  ReceiptText,
  ShoppingBag,
  Wallet,
} from 'lucide-react'
import { toast } from 'sonner'
import { DatePicker } from '@/components/DatePicker'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { DataTable } from '@/components/DataTable'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { PageShell } from '@/components/layout/PageShell'
import { LoadMore } from '@/components/LoadMore'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { PageHeader } from '@/components/PageHeader'
import { Panel } from '@/components/Panel'
import { ListSkeleton, StatGridSkeleton } from '@/components/Skeletons'
import { Stat, StatGrid } from '@/components/Stat'
import { useShowMore } from '@/hooks/useShowMore'
import { toApiError } from '@/lib/api'
import { fmtDate, todayIST } from '@/lib/dates'
import { translatePaymentMethod, translateSupplierType } from '@/lib/i18nFormatters'
import { formatMoney } from '@/lib/money'
import { PurchaseStatusBadge } from '../components/PurchaseStatusBadge'
import { SupplierFormDialog } from '../components/SupplierFormDialog'
import { useRecordSupplierPayment, useSupplierDetail, useUpdateSupplierStatus } from '../hooks'
import type { PurchaseResponse, SupplierPayment, SupplierPaymentMethod } from '../types'

const SELECT = 'border-input bg-card h-11 w-full rounded-lg border px-3 text-base sm:text-sm'

interface PaymentFormValues {
  purchaseId?: string
  amount: string
  paymentMethod: 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'OTHER'
  paymentDate: string
  referenceNumber?: string
  notes?: string
}

export default function SupplierDetailPage() {
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const detail = useSupplierDetail(id)
  const recordPayment = useRecordSupplierPayment()
  const toggleStatus = useUpdateSupplierStatus()

  const [editing, setEditing] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const [idempotencyKey, setIdempotencyKey] = useState(() =>
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `pay-${Date.now()}-${Math.random()}`,
  )

  const paymentSchema = useMemo(
    () =>
      z.object({
        purchaseId: z.string().optional(),
        amount: z
          .string()
          .trim()
          .refine((v) => !Number.isNaN(Number(v)) && Number(v) > 0, t('suppliers.errAmount')),
        paymentMethod: z.enum(['CASH', 'UPI', 'BANK_TRANSFER', 'OTHER']),
        paymentDate: z.string().min(1, t('suppliers.errDate')),
        referenceNumber: z.string().trim().max(80).optional(),
        notes: z.string().trim().max(500).optional(),
      }),
    [t],
  )

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
    control,
  } = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentSchema),
    defaultValues: {
      purchaseId: '',
      amount: '',
      paymentMethod: 'CASH',
      paymentDate: todayIST(),
      referenceNumber: '',
      notes: '',
    },
  })

  if (detail.isLoading) {
    return (
      <PageShell>
        <StatGridSkeleton count={5} />
        <ListSkeleton rows={5} />
      </PageShell>
    )
  }

  if (detail.isError || !detail.data) {
    return (
      <PageShell>
        <ErrorState
          message={detail.error ? toApiError(detail.error).message : t('suppliers.notFound')}
          onRetry={() => void detail.refetch()}
        />
      </PageShell>
    )
  }

  const { summary, purchases, payments } = detail.data
  const unpaidPurchases = purchases.filter(
    (p) => p.status !== 'CANCELLED' && Number(p.outstandingAmount ?? p.totalCost) > 0,
  )

  async function onSubmitPayment(values: PaymentFormValues) {
    setServerError(null)
    const outstanding = Number(summary.outstandingPayable)
    if (Number(values.amount) > outstanding) {
      setServerError(t('suppliers.exceedsPayable', { amount: formatMoney(outstanding) }))
      return
    }
    try {
      await recordPayment.mutateAsync({
        supplierId: summary.id,
        body: {
          purchaseId: values.purchaseId ? Number(values.purchaseId) : null,
          amount: Number(values.amount).toFixed(2),
          paymentMethod: values.paymentMethod as SupplierPaymentMethod,
          paymentDate: values.paymentDate,
          referenceNumber: values.referenceNumber?.trim() || undefined,
          notes: values.notes?.trim() || undefined,
          idempotencyKey,
        },
      })
      toast.success(t('suppliers.paymentRecordedToast'))
      reset({
        purchaseId: '',
        amount: '',
        paymentMethod: 'CASH',
        paymentDate: todayIST(),
        referenceNumber: '',
        notes: '',
      })
      setIdempotencyKey(
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `pay-${Date.now()}-${Math.random()}`,
      )
    } catch (err) {
      setServerError(toApiError(err).message)
    }
  }

  async function changeStatus() {
    try {
      await toggleStatus.mutateAsync({ id: summary.id, active: !summary.active })
      toast.success(
        summary.active ? t('suppliers.deactivatedToast') : t('suppliers.activatedToast'),
      )
    } catch (err) {
      toast.error(toApiError(err).message)
    }
  }

  return (
    <PageShell>
      <PageHeader
        title={summary.name}
        breadcrumbs={[
          { label: t('staff.groups.buy') },
          { label: t('nav.suppliers'), to: '/staff/suppliers' },
          { label: summary.name },
        ]}
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              loading={toggleStatus.isPending}
              onClick={() => void changeStatus()}
            >
              {summary.active ? t('suppliers.deactivateBtn') : t('suppliers.activateBtn')}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => setEditing(true)}>
              <Pencil aria-hidden /> {t('common.edit')}
            </Button>
            <Button asChild size="sm">
              <Link to="/staff/purchases/new">
                <ShoppingBag aria-hidden /> {t('insights.newPurchase')}
              </Link>
            </Button>
          </>
        }
      />

      <div className="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <span className="flex gap-1.5">
          <Badge variant="outline">{translateSupplierType(summary.type, t)}</Badge>
          <Badge variant={summary.active ? 'success' : 'warning'}>
            {summary.active ? t('common.active') : t('common.inactive')}
          </Badge>
        </span>
        {summary.phone && (
          <a
            href={`tel:${summary.phone}`}
            className="hover:text-primary tap-area inline-flex items-center gap-1.5"
          >
            <Phone className="size-3.5 shrink-0" aria-hidden /> {summary.phone}
          </a>
        )}
        {summary.address && (
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="size-3.5 shrink-0" aria-hidden /> {summary.address}
          </span>
        )}
        {summary.notes && <span>{summary.notes}</span>}
      </div>

      <StatGrid>
        <Stat
          label={t('suppliers.outstandingPayable')}
          value={formatMoney(summary.outstandingPayable)}
          tone={Number(summary.outstandingPayable) > 0 ? 'warning' : 'positive'}
          icon={<Wallet />}
        />
        <Stat
          label={t('suppliers.totalPurchases')}
          value={formatMoney(summary.totalPurchases)}
          icon={<ShoppingBag />}
        />
        <Stat
          label={t('suppliers.totalPayments')}
          value={formatMoney(summary.totalPayments)}
          icon={<IndianRupee />}
        />
        <Stat
          label={t('suppliers.purchaseCount')}
          value={summary.purchaseCount}
          icon={<ReceiptText />}
        />
        <Stat
          label={t('suppliers.lastPurchase')}
          value={summary.lastPurchaseDate ? fmtDate(summary.lastPurchaseDate) : '—'}
          icon={<CalendarDays />}
        />
      </StatGrid>

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_24rem]">
        {/* First on a phone, where the history below can be long; on the right of it on a PC. */}
        <Panel
          title={t('suppliers.recordPaymentTitle')}
          icon={<IndianRupee className="text-primary" aria-hidden />}
          className="xl:sticky xl:top-18 xl:order-last"
        >
          <form onSubmit={handleSubmit(onSubmitPayment)} className="space-y-3" noValidate>
            {serverError && (
              <p className="bg-tomato-light text-tomato rounded-lg p-3 text-sm" role="alert">
                {serverError}
              </p>
            )}
            <div className="space-y-1">
              <Label htmlFor="pay-purchase">{t('suppliers.relatedPurchase')}</Label>
              <select id="pay-purchase" {...register('purchaseId')} className={SELECT}>
                <option value="">{t('suppliers.generalPayment')}</option>
                {unpaidPurchases.map((p) => (
                  <option key={p.id} value={String(p.id)}>
                    #{p.id} {p.invoiceNumber ? `(${p.invoiceNumber})` : ''} —{' '}
                    {t('suppliers.dueAmount', {
                      amount: formatMoney(p.outstandingAmount ?? p.totalCost),
                    })}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="pay-amount">{t('suppliers.amountInput')}</Label>
              <Input
                id="pay-amount"
                type="number"
                inputMode="decimal"
                step="0.01"
                placeholder="0.00"
                aria-invalid={!!errors.amount}
                {...register('amount')}
              />
              {errors.amount && <p className="text-destructive text-xs">{errors.amount.message}</p>}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label htmlFor="pay-method">{t('suppliers.methodInput')}</Label>
                <select id="pay-method" {...register('paymentMethod')} className={SELECT}>
                  <option value="CASH">{t('suppliers.methodCash')}</option>
                  <option value="UPI">{t('staff.sale.upi')}</option>
                  <option value="BANK_TRANSFER">{t('suppliers.methodBank')}</option>
                  <option value="OTHER">{t('suppliers.methodOther')}</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="pay-date">{t('suppliers.dateInput')}</Label>
                <Controller
                  control={control}
                  name="paymentDate"
                  render={({ field }) => (
                    <DatePicker
                      id="pay-date"
                      label={t('suppliers.dateInput')}
                      value={field.value}
                      onChange={field.onChange}
                      max={todayIST()}
                      className="w-full"
                    />
                  )}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="pay-ref">{t('suppliers.refNumber')}</Label>
              <Input
                id="pay-ref"
                placeholder={t('suppliers.refPlaceholder')}
                {...register('referenceNumber')}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="pay-notes">{t('suppliers.notesLabel')}</Label>
              <Input
                id="pay-notes"
                placeholder={t('suppliers.notesPlaceholder')}
                {...register('notes')}
              />
            </div>
            <Button
              type="submit"
              className="w-full"
              loading={recordPayment.isPending}
              disabled={Number(summary.outstandingPayable) <= 0}
            >
              {t('suppliers.recordPaymentBtn')}
            </Button>
          </form>
        </Panel>

        <Tabs defaultValue="purchases" className="min-w-0">
          <TabsList>
            <TabsTrigger value="purchases">
              {t('suppliers.purchaseHistoryTab', { count: purchases.length })}
            </TabsTrigger>
            <TabsTrigger value="payments">
              {t('suppliers.paymentLedgerTab', { count: payments.length })}
            </TabsTrigger>
          </TabsList>
          <TabsContent value="purchases">
            <PurchaseHistory purchases={purchases} />
          </TabsContent>
          <TabsContent value="payments">
            <PaymentHistory payments={payments} />
          </TabsContent>
        </Tabs>
      </div>

      {editing && <SupplierFormDialog supplier={summary} onClose={() => setEditing(false)} />}
    </PageShell>
  )
}

function PurchaseHistory({ purchases }: { purchases: PurchaseResponse[] }) {
  const { t } = useTranslation()
  const more = useShowMore(purchases, 30)
  if (purchases.length === 0) {
    return (
      <EmptyState
        title={t('suppliers.noPurchasesTitle')}
        description={t('suppliers.noPurchasesDesc')}
      />
    )
  }
  return (
    <>
      <DataTable stacked aria-label={t('staff.purchase.purchasesTitle')}>
        <thead>
          <tr>
            <th className="text-left">{t('nav.purchases')}</th>
            <th className="text-left">{t('staff.purchase.purchaseDate')}</th>
            <th className="text-left">{t('orders.items')}</th>
            <th className="text-left">{t('common.status')}</th>
            <th className="text-right">{t('staff.purchase.totalCost')}</th>
          </tr>
        </thead>
        <tbody>
          {more.visible.map((p) => (
            <tr key={p.id}>
              <td className="font-semibold">
                <Link to={`/staff/purchases/${p.id}`} className="text-primary hover:underline">
                  {t('suppliers.purchaseTitle', { id: p.id })}
                </Link>
                {p.invoiceNumber && (
                  <span className="text-muted-foreground font-normal"> · {p.invoiceNumber}</span>
                )}
              </td>
              <td className="whitespace-nowrap">{fmtDate(p.purchaseDate)}</td>
              <td>{t('suppliers.itemsCount', { count: p.items.length })}</td>
              <td>
                <PurchaseStatusBadge purchase={p} />
              </td>
              <td data-main="" className="text-right font-bold">
                <MoneyDisplay value={p.totalCost} />
              </td>
            </tr>
          ))}
        </tbody>
      </DataTable>
      <LoadMore
        shown={more.shown}
        total={more.total}
        hasMore={more.hasMore}
        onMore={more.showMore}
      />
    </>
  )
}

function PaymentHistory({ payments }: { payments: SupplierPayment[] }) {
  const { t } = useTranslation()
  const more = useShowMore(payments, 30)
  if (payments.length === 0) {
    return (
      <EmptyState
        title={t('suppliers.noPaymentsTitle')}
        description={t('suppliers.noPaymentsDesc')}
      />
    )
  }
  return (
    <>
      <DataTable stacked aria-label={t('suppliers.totalPayments')}>
        <thead>
          <tr>
            <th className="text-left">{t('suppliers.paidOn')}</th>
            <th className="text-left">{t('suppliers.paidBy')}</th>
            <th className="text-left">{t('suppliers.paidFor')}</th>
            <th className="text-left">{t('suppliers.refNumber')}</th>
            <th className="text-left">{t('suppliers.notesLabel')}</th>
            <th className="text-right">{t('suppliers.paidAmount')}</th>
          </tr>
        </thead>
        <tbody>
          {more.visible.map((pay) => (
            <tr key={pay.id}>
              <td className="font-semibold whitespace-nowrap">{fmtDate(pay.paymentDate)}</td>
              <td>{translatePaymentMethod(pay.paymentMethod, t)}</td>
              <td>
                {pay.purchaseId
                  ? t('suppliers.purchaseTitle', { id: pay.purchaseId })
                  : t('suppliers.generalPaymentLabel')}
              </td>
              <td
                data-label={pay.referenceNumber ? t('suppliers.refNumber') : undefined}
                className="break-all"
              >
                {pay.referenceNumber}
              </td>
              <td data-wide="">{pay.notes}</td>
              <td data-main="" className="text-right font-bold">
                <MoneyDisplay value={pay.amount} />
              </td>
            </tr>
          ))}
        </tbody>
      </DataTable>
      <LoadMore
        shown={more.shown}
        total={more.total}
        hasMore={more.hasMore}
        onMore={more.showMore}
      />
    </>
  )
}
