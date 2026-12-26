import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Award, Coins, History } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { PageShell } from '@/components/layout/PageShell'
import { LoadMore } from '@/components/LoadMore'
import { PageHeader } from '@/components/PageHeader'
import { Panel } from '@/components/Panel'
import { ListSkeleton } from '@/components/Skeletons'
import { useShowMore } from '@/hooks/useShowMore'
import { fmtDateTime } from '@/lib/dates'
import { formatPrice } from '@/lib/money'
import { cn } from '@/lib/utils'
import { useMyLoyalty } from '../api'

export default function LoyaltyPage() {
  const { t } = useTranslation()
  const loyaltyQuery = useMyLoyalty()
  const history = useShowMore(loyaltyQuery.data?.transactions ?? [])

  if (loyaltyQuery.isLoading) {
    return (
      <PageShell>
        <ListSkeleton rows={4} />
      </PageShell>
    )
  }

  if (loyaltyQuery.isError || !loyaltyQuery.data) {
    return (
      <PageShell>
        <ErrorState onRetry={() => void loyaltyQuery.refetch()} />
      </PageShell>
    )
  }

  const data = loyaltyQuery.data

  return (
    <PageShell>
      <PageHeader backTo="/shop/account" title={t('loyalty.pageTitle')} serif />

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[22rem_minmax(0,1fr)]">
        <Card className="bg-primary text-primary-foreground space-y-3 p-5 lg:sticky lg:top-18">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-sm font-semibold">
              <Award className="text-turmeric size-4.5" aria-hidden />
              {t('loyalty.availableBalance')}
            </span>
            <Badge variant="secondary">
              {data.enabled ? t('loyalty.programActive') : t('loyalty.programPaused')}
            </Badge>
          </div>
          <p
            className="font-display money-num text-4xl font-extrabold"
            data-testid="loyalty-balance"
          >
            {t('reports.ptsUnit', { count: data.balance })}
          </p>
          <p className="text-sm">
            {t('loyalty.worthLine', {
              worth: formatPrice(data.balance * data.rupeesPerPoint),
              rate: formatPrice(data.rupeesPerPoint),
            })}
          </p>
          <ul className="border-primary-foreground/20 space-y-1 border-t pt-3 text-sm">
            <li>{t('loyalty.earnRuleLine', { pts: data.pointsPer100Inr })}</li>
            <li>
              {t('loyalty.redeemRuleLine', {
                min: data.minRedeemPoints,
                max: data.maxRedeemPointsPerOrder,
              })}
            </li>
          </ul>
        </Card>

        <Panel
          title={t('loyalty.pointsHistory')}
          icon={<History className="text-primary" aria-hidden />}
        >
          {history.total === 0 ? (
            <EmptyState
              icon={<Coins className="size-7" aria-hidden />}
              title={t('loyalty.emptyTitle')}
              description={t('loyalty.emptyDesc')}
              actionLabel={t('loyalty.shopVegetablesBtn')}
              actionTo="/shop"
            />
          ) : (
            <>
              <ul className="divide-border/70 -my-2 divide-y">
                {history.visible.map((tx) => (
                  <li
                    key={tx.id}
                    className="flex items-center justify-between gap-3 py-2.5 text-sm"
                  >
                    <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                      <Badge
                        variant={
                          tx.type === 'EARN'
                            ? 'success'
                            : tx.type === 'REDEEM'
                              ? 'secondary'
                              : 'warning'
                        }
                      >
                        {t(`loyalty.txType.${tx.type}`)}
                      </Badge>
                      {tx.orderId && (
                        <Link
                          to={`/shop/orders/${tx.orderId}`}
                          className="text-primary tap-area font-semibold hover:underline"
                        >
                          {t('loyalty.orderRef', { id: tx.orderId })}
                        </Link>
                      )}
                      <span className="text-muted-foreground text-xs">
                        {fmtDateTime(tx.createdAt)}
                      </span>
                    </div>
                    <span
                      className={cn(
                        'font-display money-num shrink-0 font-bold',
                        tx.points >= 0 ? 'text-primary' : 'text-tomato',
                      )}
                    >
                      {tx.points >= 0 ? '+' : '−'}
                      {t('reports.ptsUnit', { count: Math.abs(tx.points) })}
                    </span>
                  </li>
                ))}
              </ul>
              <LoadMore
                shown={history.shown}
                total={history.total}
                hasMore={history.hasMore}
                onMore={history.showMore}
              />
            </>
          )}
        </Panel>
      </div>
    </PageShell>
  )
}
