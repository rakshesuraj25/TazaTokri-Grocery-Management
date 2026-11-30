import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  Banknote,
  Calculator,
  CheckCircle2,
  Clock,
  CreditCard,
  Lock,
  Smartphone,
  Truck,
} from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { PageHeader } from '@/components/PageHeader'
import { Stat } from '@/components/Stat'
import { toApiError } from '@/lib/api'
import { fmtDate, fmtTime, todayIST } from '@/lib/dates'
import { formatMoney } from '@/lib/money'
import {
  useCashClosingHistory,
  useCloseCashDay,
  useDailyCashTally,
} from '../cashClosingApi'

export default function CashClosingPage() {
  const { t } = useTranslation()
  const today = todayIST()
  const [businessDate, setBusinessDate] = useState(today)
  const tallyQuery = useDailyCashTally(businessDate)
  const historyQuery = useCashClosingHistory()
  const closeMutation = useCloseCashDay()

  const [openingCash, setOpeningCash] = useState('0')
  const [cashExpenses, setCashExpenses] = useState('0')
  const [expenseNote, setExpenseNote] = useState('')
  const [actualCounted, setActualCounted] = useState('')
  const [closingNote, setClosingNote] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const submittingRef = useRef(false)

  useEffect(() => {
    const data = tallyQuery.data
    if (!data) return
    setFormError(null)
    if (data.status === 'CLOSED') {
      setOpeningCash(String(data.openingCash))
      setCashExpenses(String(data.cashExpenses))
      setExpenseNote(data.expenseNote ?? '')
      setActualCounted(data.actualCashCounted !== null ? String(data.actualCashCounted) : '')
      setClosingNote(data.note ?? '')
    } else {
      setOpeningCash(String(data.suggestedOpeningCash ?? 0))
      setCashExpenses('0')
      setExpenseNote('')
      setActualCounted('')
      setClosingNote('')
    }
  }, [tallyQuery.data])

  const tally = tallyQuery.data

  const liveCalc = useMemo(() => {
    if (!tally) return null
    const opening = tally.status === 'CLOSED' ? tally.openingCash : Number(openingCash)
    const expenses = tally.status === 'CLOSED' ? tally.cashExpenses : Number(cashExpenses)
    const validInputs =
      Number.isFinite(opening) && opening >= 0 && Number.isFinite(expenses) && expenses >= 0
    const expected =
      tally.status === 'CLOSED'
        ? tally.expectedCash
        : validInputs
          ? Number(
              (
                opening +
                tally.shopCashSales +
                tally.codCashSettledToShop -
                expenses -
                tally.cashRefunds
              ).toFixed(2),
            )
          : tally.expectedCash

    const countedNum =
      tally.status === 'CLOSED'
        ? tally.actualCashCounted
        : actualCounted.trim() === ''
          ? null
          : Number(actualCounted)
    const diff =
      tally.status === 'CLOSED'
        ? tally.difference
        : countedNum !== null && Number.isFinite(countedNum) && countedNum >= 0
          ? Number((countedNum - expected).toFixed(2))
          : null

    const digitalTotal = Number(
      (tally.posUpiSales + tally.deliveryUpiCollections + tally.razorpayCollections).toFixed(2),
    )

    return { expected, countedNum, diff, digitalTotal }
  }, [tally, openingCash, cashExpenses, actualCounted])

  const handleCloseDay = (e: React.FormEvent) => {
    e.preventDefault()
    if (!tally || tally.status === 'CLOSED' || closeMutation.isPending || submittingRef.current) {
      return
    }
    setFormError(null)

    const opening = Number(openingCash)
    const expenses = Number(cashExpenses || 0)
    const counted = actualCounted.trim() === '' ? Number.NaN : Number(actualCounted)

    if (!Number.isFinite(opening) || opening < 0) {
      setFormError(t('cashClosing.errOpening'))
      return
    }
    if (!Number.isFinite(expenses) || expenses < 0) {
      setFormError(t('cashClosing.errExpenses'))
      return
    }
    if (!Number.isFinite(counted) || counted < 0) {
      setFormError(t('cashClosing.errCounted'))
      return
    }

    submittingRef.current = true
    closeMutation.mutate(
      {
        date: businessDate,
        openingCash: opening,
        cashExpenses: expenses,
        expenseNote: expenseNote.trim() || undefined,
        actualCashCounted: counted,
        note: closingNote.trim() || undefined,
      },
      {
        onSuccess: () => {
          submittingRef.current = false
          toast.success(t('cashClosing.completedToast', { date: fmtDate(businessDate) }))
        },
        onError: (err) => {
          submittingRef.current = false
          setFormError(toApiError(err).message)
        },
      },
    )
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-5">
      <PageHeader
        title={t('cashClosing.title')}
        breadcrumbs={[
          { label: t('reports.moneyBreadcrumb') },
          { label: t('nav.cashClosing') },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Label htmlFor="closing-date" className="text-xs font-semibold">
              {t('cashClosing.businessDate')}
            </Label>
            <Input
              id="closing-date"
              type="date"
              max={today}
              value={businessDate}
              onChange={(e) => {
                if (e.target.value) setBusinessDate(e.target.value)
              }}
              className="w-auto"
            />
            {tally && (
              <Badge variant={tally.status === 'CLOSED' ? 'success' : 'warning'}>
                {tally.status === 'CLOSED' ? t('cashClosing.closed') : t('cashClosing.open')}
              </Badge>
            )}
          </div>
        }
      />

      {tallyQuery.isLoading ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="skeleton h-24 rounded-2xl" />
          ))}
        </div>
      ) : tallyQuery.isError || !tally || !liveCalc ? (
        <ErrorState onRetry={() => void tallyQuery.refetch()} />
      ) : (
        <>
          {!tally.hasTransactions && (
            <EmptyState
              icon={<Calculator className="size-7" aria-hidden />}
              title={t('cashClosing.noTxTitle', { date: fmtDate(tally.date) })}
              description={t('cashClosing.noTxDesc')}
            />
          )}

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat
              label={t('cashClosing.expectedDrawerCash')}
              value={formatMoney(liveCalc.expected)}
              icon={<Banknote className="size-5" />}
              tone="positive"
            />
            <Stat
              label={t('cashClosing.shopCashSales')}
              value={formatMoney(tally.shopCashSales)}
              hint={t('cashClosing.billsCount', { count: tally.shopCashBills })}
              icon={<Calculator className="size-5" />}
            />
            <Stat
              label={t('overview.codSettledToShop')}
              value={formatMoney(tally.codCashSettledToShop)}
              hint={t('cashClosing.pendingRidersHint', {
                amount: formatMoney(tally.codCashPendingSettlement),
              })}
              icon={<Truck className="size-5" />}
              tone={tally.codCashPendingSettlement > 0 ? 'warning' : 'neutral'}
            />
            <Stat
              label={t('cashClosing.digitalUpiTotal')}
              value={formatMoney(liveCalc.digitalTotal)}
              hint={t('cashClosing.notInDrawer')}
              icon={<Smartphone className="size-5" />}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
            {/* Breakdown */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{t('cashClosing.breakdownTitle')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                <div className="space-y-2 rounded-xl border p-3.5">
                  <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
                    {t('cashClosing.drawerFlowHeading')}
                  </p>
                  <div className="flex justify-between">
                    <span>{t('cashClosing.openingBalance')}</span>
                    <MoneyDisplay
                      value={tally.status === 'CLOSED' ? tally.openingCash : Number(openingCash || 0)}
                    />
                  </div>
                  <div className="flex justify-between">
                    <span>{t('cashClosing.plusPosCash')}</span>
                    <MoneyDisplay value={tally.shopCashSales} />
                  </div>
                  <div className="flex justify-between">
                    <span>{t('cashClosing.plusCodSettled')}</span>
                    <MoneyDisplay value={tally.codCashSettledToShop} />
                  </div>
                  <div className="flex justify-between text-destructive">
                    <span>{t('cashClosing.minusExpenses')}</span>
                    <MoneyDisplay
                      value={
                        tally.status === 'CLOSED' ? tally.cashExpenses : Number(cashExpenses || 0)
                      }
                    />
                  </div>
                  <div className="flex justify-between text-destructive">
                    <span>{t('cashClosing.minusRefunds')}</span>
                    <MoneyDisplay value={tally.cashRefunds} />
                  </div>
                  <div className="flex justify-between border-t pt-2 font-bold">
                    <span>{t('cashClosing.expectedCashInDrawer')}</span>
                    <MoneyDisplay
                      value={liveCalc.expected}
                      className="text-primary text-base font-extrabold"
                    />
                  </div>
                </div>

                <div className="space-y-2 rounded-xl border p-3.5">
                  <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
                    {t('cashClosing.codStatusHeading')}
                  </p>
                  <div className="flex justify-between">
                    <span>
                      {t('cashClosing.codCollectedByRiders', { date: fmtDate(tally.date) })}
                    </span>
                    <MoneyDisplay value={tally.codCashCollected} />
                  </div>
                  <div className="flex justify-between">
                    <span>
                      {t('cashClosing.codSettledOnDate', { date: fmtDate(tally.date) })}
                    </span>
                    <MoneyDisplay value={tally.codCashSettledToShop} />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">{t('cashClosing.unsettledWithDelivery')}</span>
                    <div className="flex items-center gap-2">
                      <MoneyDisplay value={tally.codCashPendingSettlement} className="font-bold" />
                      {tally.codCashPendingSettlement > 0 && (
                        <Button asChild size="sm" variant="outline" className="h-7 rounded-full text-xs">
                          <Link to="/staff/payments">{t('cashClosing.settleBtn')}</Link>
                        </Button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="space-y-2 rounded-xl border p-3.5">
                  <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
                    {t('cashClosing.digitalHeading')}
                  </p>
                  <div className="flex justify-between">
                    <span>{t('cashClosing.posUpiBills', { count: tally.posUpiBills })}</span>
                    <MoneyDisplay value={tally.posUpiSales} />
                  </div>
                  <div className="flex justify-between">
                    <span>{t('cashClosing.deliveryUpiQr')}</span>
                    <MoneyDisplay value={tally.deliveryUpiCollections} />
                  </div>
                  <div className="flex justify-between">
                    <span>{t('cashClosing.razorpayCollections')}</span>
                    <MoneyDisplay value={tally.razorpayCollections} />
                  </div>
                  {tally.digitalRefunds > 0 && (
                    <div className="flex justify-between text-muted-foreground">
                      <span>{t('cashClosing.razorpayRefunds')}</span>
                      <MoneyDisplay value={tally.digitalRefunds} />
                    </div>
                  )}
                  <div className="flex justify-between border-t pt-2 text-muted-foreground">
                    <span>{t('cashClosing.purchaseSpendRef')}</span>
                    <MoneyDisplay value={tally.purchaseSpend} />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Count & Close */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  {tally.status === 'CLOSED' ? (
                    <>
                      <Lock className="text-primary size-4" aria-hidden />
                      {t('cashClosing.closingSummaryTitle')}
                    </>
                  ) : (
                    <>
                      <CreditCard className="text-primary size-4" aria-hidden />
                      {t('cashClosing.countAndCloseTitle')}
                    </>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {tally.status === 'CLOSED' ? (
                  <div className="space-y-4">
                    <div className="bg-secondary/50 space-y-2 rounded-xl border p-4 text-sm">
                      <div className="flex items-center gap-2 font-bold text-primary">
                        <CheckCircle2 className="size-4" aria-hidden />
                        <span>{t('cashClosing.dayClosedFor', { date: fmtDate(tally.date) })}</span>
                      </div>
                      {tally.closedAt && (
                        <p className="text-muted-foreground text-xs">
                          {t('cashClosing.closedByOn', {
                            name: tally.closedBy,
                            date: fmtDate(tally.closedAt),
                            time: fmtTime(tally.closedAt),
                          })}
                        </p>
                      )}
                      <div className="space-y-1.5 border-t pt-2.5">
                        <div className="flex justify-between">
                          <span>{t('cashClosing.expectedCash')}</span>
                          <MoneyDisplay value={tally.expectedCash} />
                        </div>
                        <div className="flex justify-between font-semibold">
                          <span>{t('cashClosing.actualCashCounted')}</span>
                          <MoneyDisplay value={tally.actualCashCounted ?? 0} />
                        </div>
                        <DifferenceRow diff={tally.difference ?? 0} />
                      </div>
                      {tally.expenseNote && (
                        <p className="text-muted-foreground pt-1 text-xs">
                          {t('cashClosing.expenseNoteLabel')}: {tally.expenseNote}
                        </p>
                      )}
                      {tally.note && (
                        <p className="text-muted-foreground text-xs">
                          {t('cashClosing.closingNoteLabel')}: {tally.note}
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleCloseDay} noValidate className="space-y-4">
                    {formError && (
                      <div
                        role="alert"
                        className="bg-tomato-light text-tomato rounded-xl border border-red-200/70 p-3 text-sm font-medium"
                      >
                        {formError}
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="opening-cash">{t('cashClosing.openingCashInput')}</Label>
                        <Input
                          id="opening-cash"
                          type="number"
                          min="0"
                          step="0.01"
                          value={openingCash}
                          onChange={(e) => setOpeningCash(e.target.value)}
                        />
                        {tally.suggestedOpeningCash > 0 && (
                          <p className="text-muted-foreground text-[11px]">
                            {t('cashClosing.carriedFromPrev', {
                              amount: formatMoney(tally.suggestedOpeningCash),
                            })}
                          </p>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="cash-expenses">{t('cashClosing.expensesInput')}</Label>
                        <Input
                          id="cash-expenses"
                          type="number"
                          min="0"
                          step="0.01"
                          value={cashExpenses}
                          onChange={(e) => setCashExpenses(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="expense-note">{t('cashClosing.expenseNoteOptional')}</Label>
                      <Input
                        id="expense-note"
                        placeholder={t('cashClosing.expenseNotePlaceholder')}
                        value={expenseNote}
                        onChange={(e) => setExpenseNote(e.target.value)}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="actual-counted">{t('cashClosing.actualCountedInput')}</Label>
                      <Input
                        id="actual-counted"
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder={t('cashClosing.actualCountedPlaceholder')}
                        value={actualCounted}
                        onChange={(e) => setActualCounted(e.target.value)}
                      />
                    </div>

                    <div className="space-y-1.5 rounded-xl border p-3 text-sm">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">{t('cashClosing.expectedCash')}</span>
                        <MoneyDisplay value={liveCalc.expected} className="font-bold" />
                      </div>
                      {liveCalc.diff !== null && <DifferenceRow diff={liveCalc.diff} />}
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="closing-note">{t('cashClosing.closingNoteOptional')}</Label>
                      <Input
                        id="closing-note"
                        placeholder={t('cashClosing.closingNotePlaceholder')}
                        value={closingNote}
                        onChange={(e) => setClosingNote(e.target.value)}
                      />
                    </div>

                    <Button
                      type="submit"
                      size="lg"
                      className="w-full"
                      loading={closeMutation.isPending}
                      disabled={closeMutation.isPending}
                    >
                      {t('cashClosing.completeClosingBtn')}
                    </Button>
                  </form>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Closing History */}
          {historyQuery.data && historyQuery.data.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Clock className="text-primary size-4" aria-hidden />
                  {t('cashClosing.recentClosingsTitle')}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[540px] text-left text-sm">
                    <thead className="bg-muted/50 text-xs uppercase">
                      <tr>
                        <th className="px-3 py-2">{t('cashClosing.colDate')}</th>
                        <th className="px-3 py-2">{t('cashClosing.colExpected')}</th>
                        <th className="px-3 py-2">{t('cashClosing.colCounted')}</th>
                        <th className="px-3 py-2">{t('cashClosing.colDifference')}</th>
                        <th className="px-3 py-2">{t('cashClosing.colClosedBy')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {historyQuery.data.map((row) => (
                        <tr key={row.date} className="hover:bg-muted/30">
                          <td className="px-3 py-2 font-medium">
                            <button
                              type="button"
                              onClick={() => setBusinessDate(row.date)}
                              className="text-primary hover:underline"
                            >
                              {fmtDate(row.date)}
                            </button>
                          </td>
                          <td className="px-3 py-2">
                            <MoneyDisplay value={row.expectedCash} />
                          </td>
                          <td className="px-3 py-2">
                            <MoneyDisplay value={row.actualCashCounted} />
                          </td>
                          <td className="px-3 py-2">
                            <DifferenceBadge diff={row.difference} />
                          </td>
                          <td className="text-muted-foreground px-3 py-2 text-xs">
                            {row.closedBy}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  )
}

function DifferenceRow({ diff }: { diff: number }) {
  const { t } = useTranslation()
  const isShort = diff < -0.005
  return (
    <div className="flex items-center justify-between border-t pt-2 font-bold">
      <span className="flex items-center gap-1.5">
        {isShort && <AlertTriangle className="text-destructive size-4" aria-hidden />}
        <span>{t('cashClosing.difference')}</span>
      </span>
      <DifferenceBadge diff={diff} />
    </div>
  )
}

function DifferenceBadge({ diff }: { diff: number }) {
  const { t } = useTranslation()
  if (Math.abs(diff) < 0.005) {
    return <Badge variant="success">{t('cashClosing.matchedBadge')}</Badge>
  }
  if (diff < 0) {
    return (
      <Badge variant="destructive">
        {t('cashClosing.shortBadge', { amount: formatMoney(Math.abs(diff)) })}
      </Badge>
    )
  }
  return (
    <Badge variant="warning">
      {t('cashClosing.excessBadge', { amount: formatMoney(diff) })}
    </Badge>
  )
}
