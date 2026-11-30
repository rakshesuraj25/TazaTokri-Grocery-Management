import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { ArrowLeft, Award, Coins, History } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { ListSkeleton } from '@/components/Skeletons'
import { fmtDate, fmtTime } from '@/lib/dates'
import { formatMoney } from '@/lib/money'
import { useMyLoyalty } from '../api'

export default function LoyaltyPage() {
  const { t } = useTranslation()
  const loyaltyQuery = useMyLoyalty()

  if (loyaltyQuery.isLoading) {
    return (
      <div className="mx-auto max-w-3xl p-4">
        <ListSkeleton rows={4} />
      </div>
    )
  }

  if (loyaltyQuery.isError || !loyaltyQuery.data) {
    return <ErrorState onRetry={() => void loyaltyQuery.refetch()} />
  }

  const data = loyaltyQuery.data

  return (
    <div className="mx-auto max-w-3xl space-y-5 p-4">
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="icon">
          <Link to="/shop/account" aria-label={t('common.back')}>
            <ArrowLeft className="size-5" />
          </Link>
        </Button>
        <h1 className="font-organic text-2xl font-bold">{t('loyalty.pageTitle')}</h1>
      </div>

      <Card className="bg-primary text-primary-foreground space-y-3 rounded-3xl p-5 shadow-md">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 text-xs font-bold tracking-wide uppercase">
            <Award className="text-turmeric size-4" aria-hidden />
            {t('loyalty.availableBalance')}
          </span>
          <Badge variant="secondary">
            {data.enabled ? t('loyalty.programActive') : t('loyalty.programPaused')}
          </Badge>
        </div>
        <p className="font-display text-4xl font-extrabold" data-testid="loyalty-balance">
          {t('reports.ptsUnit', { count: data.balance })}
        </p>
        <p className="text-sm text-white/90">
          {t('loyalty.worthLine', {
            worth: formatMoney(data.balance * data.rupeesPerPoint),
            rate: formatMoney(data.rupeesPerPoint),
          })}
        </p>
        <div className="flex flex-wrap gap-3 border-t border-white/15 pt-3 text-xs text-white/85">
          <span>{t('loyalty.earnRuleLine', { pts: data.pointsPer100Inr })}</span>
          <span>•</span>
          <span>
            {t('loyalty.redeemRuleLine', {
              min: data.minRedeemPoints,
              max: data.maxRedeemPointsPerOrder,
            })}
          </span>
        </div>
      </Card>

      <Card className="space-y-3 p-4 sm:p-5">
        <h2 className="font-display flex items-center gap-2 text-base font-bold">
          <History className="text-primary size-4" aria-hidden />
          {t('loyalty.pointsHistory')}
        </h2>

        {data.transactions.length === 0 ? (
          <EmptyState
            icon={<Coins className="size-7" aria-hidden />}
            title={t('loyalty.emptyTitle')}
            description={t('loyalty.emptyDesc')}
            actionLabel={t('loyalty.shopVegetablesBtn')}
            actionTo="/shop"
          />
        ) : (
          <ul className="divide-y">
            {data.transactions.map((tx) => (
              <li
                key={tx.id}
                className="flex items-center justify-between gap-3 py-3 text-sm"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        tx.type === 'EARN'
                          ? 'success'
                          : tx.type === 'REDEEM'
                            ? 'secondary'
                            : 'warning'
                      }
                    >
                      {t(`loyalty.txType.${tx.type}`, {
                        defaultValue: tx.type.replaceAll('_', ' '),
                      })}
                    </Badge>
                    {tx.orderId && (
                      <Link
                        to={`/shop/orders/${tx.orderId}`}
                        className="text-primary text-xs font-semibold hover:underline"
                      >
                        {t('loyalty.orderRef', { id: tx.orderId })}
                      </Link>
                    )}
                  </div>
                  <p className="text-muted-foreground mt-1 truncate text-xs">
                    {tx.description ?? t('loyalty.defaultTxDesc')} · {fmtDate(tx.createdAt)}{' '}
                    {fmtTime(tx.createdAt)}
                  </p>
                </div>
                <span
                  className={`font-display shrink-0 font-bold ${
                    tx.points >= 0 ? 'text-primary' : 'text-foreground'
                  }`}
                >
                  {t('reports.ptsUnit', {
                    count: (tx.points >= 0 ? `+${tx.points}` : String(tx.points)) as unknown as number,
                  })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
