import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { AlertTriangle, CheckCircle2, EyeOff, Tag, Zap } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { ProductVisibilityCode, ProductVisibilityStatus } from '../visibility'

const LABEL_KEY: Record<ProductVisibilityCode, string> = {
  PUBLISHED: 'staff.catalog.visibility.published',
  HIDDEN_STOCKED: 'staff.catalog.visibility.hidden',
  OUT_OF_STOCK: 'common.outOfStock',
  INACTIVE: 'staff.catalog.visibility.inactive',
}

interface VisibilityStatusBlockProps {
  visibility: ProductVisibilityStatus
  editTo?: string
  onQuickPrice?: () => void
  onQuickEnableAvailable?: () => void
  compact?: boolean
}

export function VisibilityStatusBlock({
  visibility,
  editTo,
  onQuickPrice,
  onQuickEnableAvailable,
  compact = false,
}: VisibilityStatusBlockProps) {
  const { t } = useTranslation()
  const reasons = [
    ...(visibility.missingPrice ? [t('staff.catalog.visibility.missingPrice')] : []),
    ...(visibility.notAvailableToday ? [t('staff.catalog.visibility.notAvailable')] : []),
  ]

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <Badge
          variant={visibility.badgeVariant}
          className="inline-flex items-center gap-1 whitespace-nowrap"
        >
          {visibility.code === 'PUBLISHED' ? (
            <CheckCircle2 className="size-3 shrink-0" aria-hidden />
          ) : visibility.code === 'HIDDEN_STOCKED' ? (
            <AlertTriangle className="size-3 shrink-0" aria-hidden />
          ) : (
            <EyeOff className="size-3 shrink-0" aria-hidden />
          )}
          <span>{t(LABEL_KEY[visibility.code])}</span>
        </Badge>

        {visibility.code === 'HIDDEN_STOCKED' &&
          reasons.map((reason) => (
            <span
              key={reason}
              className="bg-turmeric-light text-turmeric-foreground inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold"
            >
              {reason}
            </span>
          ))}
      </div>

      {!compact && (visibility.code === 'HIDDEN_STOCKED' || onQuickPrice || editTo) && (
        <div className="flex flex-wrap items-center gap-1.5">
          {onQuickPrice && (
            <Button
              type="button"
              variant={visibility.missingPrice ? 'default' : 'outline'}
              size="sm"
              onClick={onQuickPrice}
              className="h-8 px-2.5 text-xs pointer-coarse:h-11"
            >
              <Tag className="size-3" aria-hidden />
              {visibility.missingPrice
                ? t('staff.catalog.setPriceBtn')
                : t('staff.catalog.updatePriceBtn')}
            </Button>
          )}

          {visibility.hasStock &&
            visibility.notAvailableToday &&
            visibility.code !== 'INACTIVE' &&
            onQuickEnableAvailable && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={onQuickEnableAvailable}
                className="h-8 px-2.5 text-xs pointer-coarse:h-11"
              >
                <Zap className="size-3" aria-hidden />
                {t('staff.catalog.enableAvailableToday')}
              </Button>
            )}

          {editTo && (
            <Button
              asChild
              variant="ghost"
              size="sm"
              className="h-8 px-2.5 text-xs pointer-coarse:h-11"
            >
              <Link to={editTo}>{t('common.edit')}</Link>
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
