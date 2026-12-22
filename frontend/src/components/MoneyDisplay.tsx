import { formatMoney, formatPrice } from '@/lib/money'
import { cn } from '@/lib/utils'
import { useTranslation } from 'react-i18next'

interface MoneyDisplayProps {
  value: string | number
  className?: string
  /** Customer screens: show ₹15 instead of ₹15.00 (paise still shown when not zero). */
  trimZeroPaise?: boolean
}

/** Displays a rupee value from the server (never estimated). */
export function MoneyDisplay({ value, className, trimZeroPaise = false }: MoneyDisplayProps) {
  return (
    <span className={cn('money-num', className)}>
      {trimZeroPaise ? formatPrice(value) : formatMoney(value)}
    </span>
  )
}

/** Displays an estimated rupee amount with the "Estimated" label. */
export function EstimatedAmount({
  value,
  className,
  trimZeroPaise = false,
}: MoneyDisplayProps) {
  const { t } = useTranslation()
  return (
    <span className={cn('money-num inline-flex items-center gap-1', className)}>
      <span>{trimZeroPaise ? formatPrice(value) : formatMoney(value)}</span>
      <span className="text-muted-foreground text-xs font-normal">({t('common.estimated')})</span>
    </span>
  )
}
