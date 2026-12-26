import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Ban, RotateCcw } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { CardGrid } from '@/components/layout/PageShell'
import { LoadMore } from '@/components/LoadMore'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { useAuthStore } from '@/features/auth/store'
import { useShowMore } from '@/hooks/useShowMore'
import { cn } from '@/lib/utils'
import { fmtTime, todayIST } from '@/lib/dates'
import { useSalesByDate } from '../hooks'
import type { SaleResponse } from '../types'
import { CancelSaleDialog } from './CancelSaleDialog'

interface RecentSalesTabProps {
  onSelectSale: (sale: SaleResponse) => void
  onRepeatSale?: (sale: SaleResponse) => void
}

export function RecentSalesTab({ onSelectSale, onRepeatSale }: RecentSalesTabProps) {
  const { t } = useTranslation()
  const [date, setDate] = useState(() => todayIST())
  const recentSales = useSalesByDate(date)
  const isOwner = useAuthStore((s) => Boolean(s.user?.roles.includes('OWNER')))
  const [toCancel, setToCancel] = useState<SaleResponse | null>(null)
  // The server refuses older bills and closed days; this only hides a button that cannot work
  const canCancel = isOwner && date === todayIST()
  const list = useShowMore(recentSales.data ?? [], 24, date)

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Input
          type="date"
          value={date}
          max={todayIST()}
          onChange={(e) => setDate(e.target.value)}
          aria-label={t('staff.sale.saleDate', { defaultValue: 'Sale date' })}
          className="w-44"
        />
      </div>

      {recentSales.isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="skeleton h-16" />
          ))}
        </div>
      ) : recentSales.isError ? (
        <ErrorState onRetry={() => void recentSales.refetch()} />
      ) : (recentSales.data ?? []).length === 0 ? (
        <EmptyState title={t('staff.sale.noRecentSales')} />
      ) : (
        <>
          <CardGrid min="18rem">
            {list.visible.map((sale) => {
              const cancelled = sale.status === 'CANCELLED'
              return (
                <Card
                  key={String(sale.id)}
                  data-testid={`sale-${sale.id}`}
                  className={cn(
                    'hover:border-primary/60 flex items-center justify-between gap-2 p-3.5 transition-colors',
                    cancelled && 'bg-muted/40',
                  )}
                >
                  <button
                    type="button"
                    onClick={() => onSelectSale(sale)}
                    className="min-w-0 flex-1 text-left focus:outline-none"
                  >
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <p className="font-display font-bold">#{sale.id}</p>
                      <Badge variant="secondary">
                        {t(sale.paymentMethod === 'UPI' ? 'staff.sale.upi' : 'staff.sale.cash')}
                      </Badge>
                      {cancelled && (
                        <Badge variant="destructive">{t('staff.sale.cancelledBadge')}</Badge>
                      )}
                    </div>
                    <p className="text-muted-foreground mt-0.5 text-xs">
                      {fmtTime(sale.createdAt)} · {sale.items.length} {t('common.items')}
                    </p>
                    {cancelled && sale.cancelReason && (
                      <p className="text-muted-foreground mt-0.5 text-xs">
                        {t('staff.sale.cancelledWhy', {
                          time: sale.cancelledAt ? fmtTime(sale.cancelledAt) : '',
                          reason: sale.cancelReason,
                        })}
                      </p>
                    )}
                  </button>

                  <div className="flex shrink-0 items-center gap-2">
                    <MoneyDisplay
                      value={sale.totalAmount}
                      className={cn(
                        'font-display text-lg font-extrabold',
                        cancelled ? 'text-muted-foreground line-through' : 'text-primary',
                      )}
                    />
                    {canCancel && !cancelled && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setToCancel(sale)}
                        title={t('staff.sale.cancelBill')}
                        aria-label={`${t('staff.sale.cancelBill')} #${sale.id}`}
                      >
                        <Ban className="size-3.5" />
                      </Button>
                    )}
                    {onRepeatSale && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => onRepeatSale(sale)}
                        title={t('staff.sale.repeatLastBill', { defaultValue: 'Repeat last bill' })}
                        aria-label={`${t('staff.sale.repeatLastBill', { defaultValue: 'Repeat last bill' })} #${sale.id}`}
                      >
                        <RotateCcw className="size-3.5" />
                      </Button>
                    )}
                  </div>
                </Card>
              )
            })}
          </CardGrid>
          <LoadMore
            shown={list.shown}
            total={list.total}
            hasMore={list.hasMore}
            onMore={list.showMore}
          />
        </>
      )}

      <CancelSaleDialog sale={toCancel} onClose={() => setToCancel(null)} />
    </div>
  )
}
