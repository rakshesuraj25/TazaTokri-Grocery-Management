import { lazy, Suspense, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AiMark, AiSpark } from '@/components/AiMark'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { cn } from '@/lib/utils'
import { openAssistant, useAssistantStatus } from '../hooks'

const AssistantPanel = lazy(() =>
  import('./AssistantPanel').then((file) => ({ default: file.AssistantPanel })),
)

interface AssistantButtonProps {
  className?: string
  /** Screen width from which the words "Ask AI" show next to the sign; below it only the sign is seen. */
  labelFrom?: 'always' | 'lg'
}

/** Header button that opens the assistant. Hidden when the assistant is switched off or nobody is signed in. */
export function AssistantButton({ className, labelFrom = 'lg' }: AssistantButtonProps) {
  const { t } = useTranslation()
  const status = useAssistantStatus()
  if (!status.data?.enabled) return null
  return (
    <button
      type="button"
      onClick={openAssistant}
      title={t('assistant.open')}
      data-testid="assistant-open"
      className={cn(
        'touch-target border-primary/30 bg-sage text-primary hover:border-primary/60 hover:bg-secondary inline-flex shrink-0 items-center justify-center gap-2 rounded-[10px] border text-sm font-semibold transition-colors',
        labelFrom === 'always' ? 'px-2.5' : 'lg:px-2.5',
        className,
      )}
    >
      <AiMark size="sm" />
      <span className={cn(labelFrom === 'lg' && 'sr-only lg:not-sr-only')}>
        {t('assistant.short')}
      </span>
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
      <AiSpark />
      <span className="truncate">{t('assistant.short')}</span>
    </button>
  )
}

/** Put once in every layout. The chat's code is only fetched when somebody opens it for the first time. */
export function AssistantHost() {
  const [used, setUsed] = useState(false)

  useEffect(() => {
    const onOpen = () => setUsed(true)
    window.addEventListener('tazatokri:open-assistant', onOpen)
    return () => window.removeEventListener('tazatokri:open-assistant', onOpen)
  }, [])

  if (!used) return null
  return (
    <ErrorBoundary fallback={null}>
      <Suspense fallback={null}>
        <AssistantPanel startOpen />
      </Suspense>
    </ErrorBoundary>
  )
}
