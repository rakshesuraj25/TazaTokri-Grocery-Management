import { useTranslation } from 'react-i18next'
import { Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils'
import { openAssistant, useAssistantStatus } from '../hooks'

/** Header button that opens the assistant. Hidden when the assistant is switched off or nobody is signed in. */
export function AssistantButton({ className, withLabel = false }: { className?: string; withLabel?: boolean }) {
  const { t } = useTranslation()
  const status = useAssistantStatus()
  if (!status.data?.enabled) return null
  return (
    <button
      type="button"
      onClick={openAssistant}
      aria-label={t('assistant.open')}
      data-testid="assistant-open"
      className={cn(
        'touch-target border-border bg-card text-primary hover:bg-secondary inline-flex size-11 shrink-0 items-center justify-center gap-1.5 rounded-[10px] border text-sm font-semibold',
        withLabel && 'w-auto px-3',
        className,
      )}
    >
      <Sparkles className="size-4.5" aria-hidden />
      {withLabel && <span>{t('assistant.short')}</span>}
    </button>
  )
}

/** Fifth item for the customer's bottom menu on phones. */
export function AssistantNavItem() {
  const { t } = useTranslation()
  const status = useAssistantStatus()
  if (!status.data?.enabled) return null
  return (
    <button
      type="button"
      onClick={openAssistant}
      data-testid="assistant-nav"
      className="text-muted-foreground hover:text-primary flex min-h-14 flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-medium transition-colors duration-150"
    >
      <Sparkles className="size-5" aria-hidden />
      <span className="truncate">{t('assistant.short')}</span>
    </button>
  )
}
