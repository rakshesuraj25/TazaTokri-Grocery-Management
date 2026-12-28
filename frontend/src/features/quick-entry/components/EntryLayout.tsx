import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CheckCircle2, Undo2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { useMediaQuery } from '@/hooks/useMediaQuery'

/**
 * The box to type and speak in, the board, and the list to check. On a PC the box and the list stay in view beside the
 * board; on a phone they are above and below it.
 */
export function EntryLayout({
  saved,
  box,
  board,
  check,
}: {
  saved: ReactNode
  box: ReactNode
  board: ReactNode
  check: ReactNode
}) {
  const isWide = useMediaQuery('(min-width: 1024px)')
  if (isWide)
    return (
      <div className="grid grid-cols-[23rem_minmax(0,1fr)] items-start gap-4 2xl:grid-cols-[27rem_minmax(0,1fr)]">
        <div className="sticky top-18 flex max-h-[calc(100dvh-10rem)] flex-col gap-4">
          {saved}
          <Card className="shrink-0 p-4">{box}</Card>
          {check}
        </div>
        {board}
      </div>
    )
  return (
    <div className="space-y-4">
      {saved}
      <Card className="p-3 sm:p-4">{box}</Card>
      {board}
      {check}
    </div>
  )
}

export interface NextStep {
  to: string
  label: string
}

/** What was saved, the way back, and what usually comes next. */
export function SavedNote({
  title,
  onUndo,
  isUndoing,
  next,
}: {
  title: string
  onUndo?: () => void
  isUndoing?: boolean
  next: NextStep[]
}) {
  const { t } = useTranslation()
  return (
    <div
      role="status"
      data-testid="entry-saved"
      className="bg-sage text-secondary-foreground border-primary/25 animate-grow-in shrink-0 rounded-xl border p-3 motion-reduce:animate-none"
    >
      <p className="flex items-start gap-2 text-sm font-bold">
        <CheckCircle2 className="mt-px size-5 shrink-0" aria-hidden />
        <span className="min-w-0 break-words">{title}</span>
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        {onUndo && (
          <Button type="button" size="sm" variant="outline" loading={isUndoing} onClick={onUndo}>
            {!isUndoing && <Undo2 aria-hidden />}
            {t('quickEntry.undo')}
          </Button>
        )}
        {next.map(({ to, label }) => (
          <Button key={to} size="sm" variant="outline" asChild>
            <Link to={to}>
              {label}
              <ArrowRight aria-hidden />
            </Link>
          </Button>
        ))}
      </div>
    </div>
  )
}

/** The older ways to do the same, for who likes them better. */
export function OtherWays({ links }: { links: (NextStep & { state?: unknown })[] }) {
  const { t } = useTranslation()
  return (
    <p className="text-muted-foreground flex flex-wrap items-center gap-x-3 text-xs">
      <span>{t('quickEntry.otherWays')}</span>
      {links.map(({ to, label, state }) => (
        <Link
          key={to}
          to={to}
          state={state}
          className="text-primary inline-flex min-h-9 items-center font-semibold underline-offset-4 hover:underline pointer-coarse:min-h-11"
        >
          {label}
        </Link>
      ))}
    </p>
  )
}
