import { lazy, Suspense, useEffect, useState } from 'react'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { askedWith, OPEN_ASSISTANT } from '../hooks'

const AssistantPanel = lazy(() =>
  import('./AssistantPanel').then((file) => ({ default: file.AssistantPanel })),
)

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
