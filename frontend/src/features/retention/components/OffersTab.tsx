import { Tag } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { CardGrid } from '@/components/layout/PageShell'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'
import { toApiError } from '@/lib/api'
import { fmtDate, todayIST } from '@/lib/dates'
import { formatMoney } from '@/lib/money'
import { useOwnerPromos, useTogglePromo, type PromoOffer } from '../api'

export function OffersTab({ onEdit }: { onEdit: (offer: PromoOffer) => void }) {
  const { t } = useTranslation()
  const query = useOwnerPromos()
  const togglePromo = useTogglePromo()
  const offers = query.data ?? []

  if (query.isLoading) {
    return (
      <CardGrid min="18rem">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="skeleton h-44 rounded-xl" />
        ))}
      </CardGrid>
    )
  }
  if (query.isError) return <ErrorState onRetry={() => void query.refetch()} />
  if (offers.length === 0) {
    return (
      <EmptyState
        icon={<Tag className="size-7" aria-hidden />}
        title={t('retention.noPromosTitle')}
        description={t('retention.noPromosDesc')}
      />
    )
  }

  return (
    <CardGrid min="18rem">
      {offers.map((offer) => {
        const ended = offer.expiresAt.slice(0, 10) < todayIST()
        const rules = [
          offer.minOrderAmount > 0 &&
            t('retention.minHint', { amount: formatMoney(offer.minOrderAmount) }),
          offer.maxDiscountAmount &&
            t('retention.maxDiscHint', { amount: formatMoney(offer.maxDiscountAmount) }),
          t('retention.perCustomer', { count: offer.maxUsesPerCustomer }),
        ]
        return (
          <Card key={offer.id} className="flex flex-col gap-2 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="flex flex-wrap items-center gap-1.5">
                <Badge variant="outline" className="font-mono text-sm font-bold">
                  {offer.code}
                </Badge>
                {ended && <Badge variant="secondary">{t('retention.ended')}</Badge>}
              </span>
              <Switch
                checked={offer.enabled}
                aria-label={t('retention.toggleOfferAria', { code: offer.code })}
                onCheckedChange={(enabled) =>
                  togglePromo.mutate(
                    { id: offer.id, enabled },
                    { onError: (err) => toast.error(toApiError(err).message) },
                  )
                }
              />
            </div>
            <div>
              <h2 className="line-clamp-2 font-semibold break-words">{offer.name}</h2>
              <p className="text-primary font-display text-lg font-extrabold">
                {offer.discountType === 'PERCENTAGE'
                  ? t('retention.pctOff', { val: offer.discountValue })
                  : t('retention.flatOff', { val: formatMoney(offer.discountValue) })}
              </p>
            </div>
            <div className="text-muted-foreground space-y-0.5 text-sm">
              <p>{rules.filter(Boolean).join(' · ')}</p>
              <p>
                {fmtDate(offer.startsAt)} – {fmtDate(offer.expiresAt)}
              </p>
              <p>
                {offer.maxTotalUses
                  ? t('retention.usedOf', { count: offer.totalUsed, max: offer.maxTotalUses })
                  : t('retention.usedCount', { count: offer.totalUsed })}
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="mt-auto"
              onClick={() => onEdit(offer)}
            >
              {t('retention.editOfferBtn')}
            </Button>
          </Card>
        )
      })}
    </CardGrid>
  )
}
