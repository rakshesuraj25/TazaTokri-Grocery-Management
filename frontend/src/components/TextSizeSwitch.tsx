import { useId, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import { ALargeSmall } from 'lucide-react'
import { Switch } from '@/components/ui/switch'
import { isLargeText, setLargeText, subscribeTextSize } from '@/lib/textSize'
import { cn } from '@/lib/utils'

/** Larger words for who left the glasses at home. */
export function TextSizeSwitch({ className }: { className?: string }) {
  const { t } = useTranslation()
  const id = useId()
  const isLarge = useSyncExternalStore(subscribeTextSize, isLargeText, () => false)
  return (
    <label
      htmlFor={id}
      className={cn(
        'flex min-h-11 cursor-pointer items-center gap-3 text-sm font-semibold',
        className,
      )}
    >
      <ALargeSmall className="text-primary size-5 shrink-0" aria-hidden />
      <span className="min-w-0 flex-1">{t('common.largeText')}</span>
      <Switch id={id} checked={isLarge} onCheckedChange={setLargeText} />
    </label>
  )
}
