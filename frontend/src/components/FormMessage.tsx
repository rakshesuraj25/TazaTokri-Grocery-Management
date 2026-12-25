import type { ReactNode } from 'react'
import { AlertCircle, CheckCircle2 } from 'lucide-react'

/** What went wrong (or right) with a whole form. Put it next to the save button, where people look. */
export function FormMessage({
  tone,
  children,
}: {
  tone: 'error' | 'success'
  children: ReactNode
}) {
  if (!children) return null
  const isError = tone === 'error'
  return (
    <p
      role={isError ? 'alert' : 'status'}
      className={
        isError
          ? 'bg-tomato-light text-tomato flex items-start gap-2 rounded-lg p-3 text-sm font-medium'
          : 'bg-primary/10 text-primary flex items-start gap-2 rounded-lg p-3 text-sm font-medium'
      }
    >
      {isError ? (
        <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
      ) : (
        <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />
      )}
      <span className="min-w-0 break-words">{children}</span>
    </p>
  )
}
