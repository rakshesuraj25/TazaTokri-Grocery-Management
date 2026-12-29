import { useTranslation } from 'react-i18next'
import { Tag } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { MoneyDisplay } from '@/components/MoneyDisplay'

interface PriceLineProps {
  /** Vegetable name, for screen readers. */
  name: string
  price: string | number | null
  unitLabel: string
  /** Opens the price box. Leave out for people who may not set prices (only the owner may). */
  onEdit?: () => void
}

/** Price per unit on a staff product card; for the owner the price itself is the button to change it. */
export function PriceLine({ name, price, unitLabel, onEdit }: PriceLineProps) {
  const { t } = useTranslation()
  const text =
    price !== null ? (
      <span className="font-display text-primary text-lg leading-tight font-extrabold">
        <MoneyDisplay trimZeroPaise value={price} />{' '}
        <span className="text-muted-foreground text-xs font-medium">/ {unitLabel}</span>
      </span>
    ) : (
      <Badge variant="warning">{t('staff.sale.noPriceBadge')}</Badge>
    )
  if (!onEdit) return text

  return (
    <button
      type="button"
      onClick={onEdit}
      aria-label={`${t(price !== null ? 'staff.catalog.updatePriceBtn' : 'staff.catalog.setPriceBtn')}: ${name}`}
      className="hover:bg-secondary -mx-1.5 inline-flex min-h-8 max-w-full flex-wrap items-center gap-x-2 gap-y-1 rounded-md px-1.5 text-left transition-colors pointer-coarse:min-h-11"
    >
      {text}
      {price !== null ? (
        <Tag className="text-muted-foreground size-3.5 shrink-0" aria-hidden />
      ) : (
        <span className="text-primary inline-flex items-center gap-1 text-xs font-semibold">
          <Tag className="size-3.5" aria-hidden />
          {t('staff.catalog.setPriceBtn')}
        </span>
      )}
    </button>
  )
}
