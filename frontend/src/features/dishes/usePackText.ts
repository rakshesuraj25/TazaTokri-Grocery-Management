import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import type { PackPlan } from '@/features/catalog/listToBasket'
import { translatePackLabel } from '@/lib/i18nFormatters'

/** "2 × 500g" in the language of the customer. */
export function usePackText() {
  const { t } = useTranslation()
  return useCallback(
    ({ option, count }: PackPlan) =>
      `${count > 1 ? `${count} × ` : ''}${translatePackLabel(option.label, t)}`,
    [t],
  )
}
