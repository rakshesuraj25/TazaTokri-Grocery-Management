import { lazy, Suspense, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AiMark, AiSpark } from '@/components/AiMark'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { cn } from '@/lib/utils'
import {
  askedWith,
  OPEN_ASSISTANT,
  openAssistant,
  useAssistantStatus,
  wasAssistantUsedToday,
} from '../hooks'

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
  const [isFresh, setIsFresh] = useState(() => !wasAssistantUsedToday())

  useEffect(() => {
    const onOpen = () => setIsFresh(false)
    window.addEventListener(OPEN_ASSISTANT, onOpen)
    return () => window.removeEventListener(OPEN_ASSISTANT, onOpen)
  }, [])

  if (!status.data?.enabled) return null
  return (
    <span className={cn('relative isolate inline-flex shrink-0 rounded-xl p-0.5', className)}>
      {isFresh && (
        <span aria-hidden className="absolute inset-0 -z-10 overflow-hidden rounded-[inherit]">
          {/* A light that runs around the button until the assistant was used today. */}
          <span className="animate-ai-turn absolute -inset-x-1/4 top-1/2 -mt-[75%] aspect-square bg-[conic-gradient(transparent_55%,var(--color-primary),var(--color-turmeric),transparent_98%)]" />
        </span>
      )}
      <button
        type="button"
        onClick={() => openAssistant()}
        title={t('assistant.open')}
        data-testid="assistant-open"
        className={cn(
          'touch-target border-primary/30 bg-sage text-primary hover:border-primary/60 hover:bg-secondary inline-flex shrink-0 items-center justify-center gap-2 rounded-[10px] border text-sm font-semibold transition-colors',
          labelFrom === 'always' ? 'px-2.5' : 'lg:px-2.5',
        )}
      >
        <AiMark size="sm" isAlive={isFresh} />
        <span className={cn(labelFrom === 'lg' && 'sr-only lg:not-sr-only')}>
          {t('assistant.short')}
        </span>
      </button>
    </span>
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
      onClick={() => openAssistant()}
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
  /** What was asked when it was opened for the first time. */
  const [first, setFirst] = useState<{ question?: string } | null>(null)

  useEffect(() => {
    const onOpen = (event: Event) => setFirst((now) => now ?? { question: askedWith(event) })
    window.addEventListener(OPEN_ASSISTANT, onOpen)
    return () => window.removeEventListener(OPEN_ASSISTANT, onOpen)
  }, [])

  if (!first) return null
  return (
    <ErrorBoundary fallback={null}>
      <Suspense fallback={null}>
        <AssistantPanel startOpen startWith={first.question} />
      </Suspense>
    </ErrorBoundary>
  )
}
