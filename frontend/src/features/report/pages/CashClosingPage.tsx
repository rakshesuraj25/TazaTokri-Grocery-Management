import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  Banknote,
  Calculator,
  CheckCircle2,
  Lock,
  Smartphone,
  Truck,
} from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { DataTable } from '@/components/DataTable'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { PageShell } from '@/components/layout/PageShell'
import { LoadMore } from '@/components/LoadMore'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { MoneyRow } from '@/components/MoneyRow'
import { PageHeader } from '@/components/PageHeader'
import { Panel } from '@/components/Panel'
import { StatGridSkeleton } from '@/components/Skeletons'
import { Stat, StatGrid } from '@/components/Stat'
import { useOfflineBills } from '@/features/sales/offlineBills'
import { useShowMore } from '@/hooks/useShowMore'
import { toApiError } from '@/lib/api'
import { fmtDate, fmtTime, todayIST } from '@/lib/dates'
import { formatMoney } from '@/lib/money'
import { useCashClosingHistory, useCloseCashDay, useDailyCashTally } from '../cashClosingApi'

export default function CashClosingPage() {
  const { t } = useTranslation()
  const today = todayIST()
  const [businessDate, setBusinessDate] = useState(today)
  const tallyQuery = useDailyCashTally(businessDate)
  const historyQuery = useCashClosingHistory()
  const closeMutation = useCloseCashDay()
  const waitingBills = useOfflineBills().length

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
  const closed = tally?.status === 'CLOSED'
  const history = historyQuery.data ?? []
  const closings = useShowMore(history, 15)

  /** The day opens at the top of the page, so go there from the list at the bottom. */
  const showDay = (date: string) => {
    setBusinessDate(date)
    window.scrollTo?.({ top: 0, behavior: 'smooth' })
  }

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
    <PageShell>
      <PageHeader
        title={t('cashClosing.title')}
        breadcrumbs={[{ label: t('reports.moneyBreadcrumb') }, { label: t('nav.cashClosing') }]}
        actions={
          <>
            {tally && (
              <Badge variant={closed ? 'success' : 'warning'}>
                {closed ? t('cashClosing.closed') : t('cashClosing.open')}
              </Badge>
            )}
            <Label htmlFor="closing-date" className="text-sm">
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
              className="h-9 w-40 pointer-coarse:h-11"
            />
          </>
        }
      />

      {waitingBills > 0 && (
        <div className="border-warning/40 bg-warning/10 flex flex-wrap items-center gap-3 rounded-xl border p-3 text-sm">
          <AlertTriangle className="size-5 shrink-0" aria-hidden />
          <p className="min-w-0 flex-1 basis-48 font-medium">
            {t('staff.offline.beforeClosing', { count: waitingBills })}
          </p>
          <Button asChild size="sm" variant="outline">
            <Link to="/staff/sale">{t('staff.offline.goToCounter')}</Link>
          </Button>
        </div>
      )}

      {tallyQuery.isLoading ? (
        <>
          <StatGridSkeleton count={4} />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="skeleton h-72 rounded-xl" />
            ))}
          </div>
        </>
      ) : tallyQuery.isError || !tally || !liveCalc ? (
        <ErrorState onRetry={() => void tallyQuery.refetch()} />
      ) : (
        <>
          {!tally.hasTransactions && (
            <EmptyState
              compact
              icon={<Calculator className="size-7" aria-hidden />}
              title={t('cashClosing.noTxTitle', { date: fmtDate(tally.date) })}
              description={t('cashClosing.noTxDesc')}
            />
          )}

          <StatGrid>
            <Stat
              label={t('cashClosing.expectedDrawerCash')}
              value={formatMoney(liveCalc.expected)}
              icon={<Banknote />}
              tone="positive"
            />
            <Stat
              label={t('cashClosing.shopCashSales')}
              value={formatMoney(tally.shopCashSales)}
              hint={t('cashClosing.billsCount', { count: tally.shopCashBills })}
              icon={<Calculator />}
            />
            <Stat
              label={t('overview.codSettledToShop')}
              value={formatMoney(tally.codCashSettledToShop)}
              hint={t('cashClosing.pendingRidersHint', {
                amount: formatMoney(tally.codCashPendingSettlement),
              })}
              icon={<Truck />}
              tone={tally.codCashPendingSettlement > 0 ? 'warning' : 'neutral'}
            />
            <Stat
              label={t('cashClosing.digitalUpiTotal')}
              value={formatMoney(liveCalc.digitalTotal)}
              hint={t('cashClosing.notInDrawer')}
              icon={<Smartphone />}
            />
          </StatGrid>

          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_24rem]">
            {/* Counting is the job on this page: first on a phone, always in view on a PC. */}
            <Panel
              title={
                closed ? t('cashClosing.closingSummaryTitle') : t('cashClosing.countAndCloseTitle')
              }
              icon={
                closed ? (
                  <Lock className="text-primary" aria-hidden />
                ) : (
                  <Calculator className="text-primary" aria-hidden />
                )
              }
              className="lg:col-start-2 lg:row-span-2 lg:row-start-1 xl:sticky xl:top-18 xl:col-start-3"
            >
              {closed ? (
                <div className="space-y-3 text-sm">
                  <p className="text-primary flex items-center gap-2 font-bold">
                    <CheckCircle2 className="size-4 shrink-0" aria-hidden />
                    {t('cashClosing.dayClosedFor', { date: fmtDate(tally.date) })}
                  </p>
                  {tally.closedAt && (
                    <p className="text-muted-foreground">
                      {t('cashClosing.closedByOn', {
                        name: tally.closedBy,
                        date: fmtDate(tally.closedAt),
                        time: fmtTime(tally.closedAt),
                      })}
                    </p>
                  )}
                  <dl className="space-y-2">
                    <MoneyRow label={t('cashClosing.expectedCash')} value={tally.expectedCash} />
                    <MoneyRow
                      label={t('cashClosing.actualCashCounted')}
                      value={tally.actualCashCounted ?? 0}
                    />
                    <DifferenceRow diff={tally.difference ?? 0} />
                  </dl>
                  {tally.expenseNote && (
                    <p className="text-muted-foreground break-words">
                      {t('cashClosing.expenseNoteLabel')}: {tally.expenseNote}
                    </p>
                  )}
                  {tally.note && (
                    <p className="text-muted-foreground break-words">
                      {t('cashClosing.closingNoteLabel')}: {tally.note}
                    </p>
                  )}
                </div>
              ) : (
                <form onSubmit={handleCloseDay} noValidate className="space-y-4">
                  {formError && (
                    <div
                      role="alert"
                      className="bg-tomato-light text-tomato rounded-lg p-3 text-sm font-medium"
                    >
                      {formError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1">
                    <div className="space-y-1.5">
                      <Label htmlFor="opening-cash">{t('cashClosing.openingCashInput')}</Label>
                      <Input
                        id="opening-cash"
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="0.01"
                        value={openingCash}
                        onChange={(e) => setOpeningCash(e.target.value)}
                      />
                      {tally.suggestedOpeningCash > 0 && (
                        <p className="text-muted-foreground text-xs">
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
                        inputMode="decimal"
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
                      inputMode="decimal"
                      min="0"
                      step="0.01"
                      placeholder={t('cashClosing.actualCountedPlaceholder')}
                      value={actualCounted}
                      onChange={(e) => setActualCounted(e.target.value)}
                    />
                  </div>

                  <dl className="bg-surface-subtle space-y-2 rounded-lg p-3 text-sm">
                    <MoneyRow label={t('cashClosing.expectedCash')} value={liveCalc.expected} />
                    {liveCalc.diff !== null && <DifferenceRow diff={liveCalc.diff} />}
                  </dl>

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
                  >
                    {t('cashClosing.completeClosingBtn')}
                  </Button>
                </form>
              )}
            </Panel>

            <Panel
              title={t('cashClosing.drawerFlowHeading')}
              icon={<Banknote className="text-primary" aria-hidden />}
              className="xl:col-start-1 xl:row-start-1"
            >
              <dl className="space-y-2 text-sm">
                <MoneyRow
                  label={t('cashClosing.openingBalance')}
                  value={closed ? tally.openingCash : Number(openingCash || 0)}
                />
                <MoneyRow label={t('cashClosing.plusPosCash')} value={tally.shopCashSales} />
                <MoneyRow
                  label={t('cashClosing.plusCodSettled')}
                  value={tally.codCashSettledToShop}
                />
                <MoneyRow
                  label={t('cashClosing.minusExpenses')}
                  value={closed ? tally.cashExpenses : Number(cashExpenses || 0)}
                  className="text-destructive"
                />
                <MoneyRow
                  label={t('cashClosing.minusRefunds')}
                  value={tally.cashRefunds}
                  className="text-destructive"
                />
                <MoneyRow
                  total
                  label={t('cashClosing.expectedCashInDrawer')}
                  value={liveCalc.expected}
                  className="text-primary text-base"
                />
              </dl>
            </Panel>

            <div className="space-y-4 xl:col-start-2 xl:row-start-1">
              <Panel
                title={t('cashClosing.codStatusHeading')}
                icon={<Truck className="text-primary" aria-hidden />}
              >
                <dl className="space-y-2 text-sm">
                  <MoneyRow
                    label={t('cashClosing.codCollectedByRiders', { date: fmtDate(tally.date) })}
                    value={tally.codCashCollected}
                  />
                  <MoneyRow
                    label={t('cashClosing.codSettledOnDate', { date: fmtDate(tally.date) })}
                    value={tally.codCashSettledToShop}
                  />
                  <MoneyRow
                    total
                    label={t('cashClosing.unsettledWithDelivery')}
                    value={tally.codCashPendingSettlement}
                    action={
                      tally.codCashPendingSettlement > 0 && (
                        <Button asChild size="sm" variant="outline">
                          <Link to="/staff/payments">{t('cashClosing.settleBtn')}</Link>
                        </Button>
                      )
                    }
                  />
                </dl>
              </Panel>

              <Panel
                title={t('cashClosing.digitalHeading')}
                icon={<Smartphone className="text-primary" aria-hidden />}
              >
                <dl className="space-y-2 text-sm">
                  <MoneyRow
                    label={t('cashClosing.posUpiBills', { count: tally.posUpiBills })}
                    value={tally.posUpiSales}
                  />
                  <MoneyRow
                    label={t('cashClosing.deliveryUpiQr')}
                    value={tally.deliveryUpiCollections}
                  />
                  <MoneyRow
                    label={t('cashClosing.razorpayCollections')}
                    value={tally.razorpayCollections}
                  />
                  {tally.digitalRefunds > 0 && (
                    <MoneyRow
                      label={t('cashClosing.razorpayRefunds')}
                      value={tally.digitalRefunds}
                    />
                  )}
                  <MoneyRow
                    label={t('cashClosing.purchaseSpendRef')}
                    value={tally.purchaseSpend}
                    className="text-muted-foreground border-border/70 border-t pt-2"
                  />
                </dl>
              </Panel>
            </div>
          </div>

          {history.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-base font-bold">{t('cashClosing.recentClosingsTitle')}</h2>
              <DataTable compact stacked aria-label={t('cashClosing.recentClosingsTitle')}>
                <thead>
                  <tr>
                    <th className="text-left">{t('cashClosing.colDate')}</th>
                    <th className="text-right">{t('cashClosing.colExpected')}</th>
                    <th className="text-right">{t('cashClosing.colCounted')}</th>
                    <th className="text-right">{t('cashClosing.colDifference')}</th>
                    <th className="text-left">{t('cashClosing.colClosedBy')}</th>
                  </tr>
                </thead>
                <tbody>
                  {closings.visible.map((row) => (
                    <tr key={row.date}>
                      <td>
                        <button
                          type="button"
                          onClick={() => showDay(row.date)}
                          className="text-primary font-semibold hover:underline pointer-coarse:min-h-11"
                        >
                          {fmtDate(row.date)}
                        </button>
                      </td>
                      <td data-label={t('cashClosing.colExpected')} className="text-right">
                        <MoneyDisplay value={row.expectedCash} />
                      </td>
                      <td data-label={t('cashClosing.colCounted')} className="text-right">
                        <MoneyDisplay value={row.actualCashCounted} />
                      </td>
                      <td data-main="" className="text-right">
                        <DifferenceBadge diff={row.difference} />
                      </td>
                      <td
                        data-label={t('cashClosing.colClosedBy')}
                        className="text-muted-foreground"
                      >
                        {row.closedBy}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
              <LoadMore
                shown={closings.shown}
                total={closings.total}
                hasMore={closings.hasMore}
                onMore={closings.showMore}
              />
            </section>
          )}
        </>
      )}
    </PageShell>
  )
}

function DifferenceRow({ diff }: { diff: number }) {
  const { t } = useTranslation()
  const isShort = diff < -0.005
  return (
    <div className="border-border/70 flex items-center justify-between gap-3 border-t pt-2 font-bold">
      <dt className="flex items-center gap-1.5">
        {isShort && <AlertTriangle className="text-destructive size-4" aria-hidden />}
        {t('cashClosing.difference')}
      </dt>
      <dd>
        <DifferenceBadge diff={diff} />
      </dd>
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
    <Badge variant="warning">{t('cashClosing.excessBadge', { amount: formatMoney(diff) })}</Badge>
  )
}
