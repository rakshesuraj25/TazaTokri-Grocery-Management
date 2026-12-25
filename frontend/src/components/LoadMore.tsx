import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface LoadMoreProps {
  /** 0 while a filter has found nothing yet in the parts that are here: then only the button shows. */
  shown: number
  /** Leave out when the server does not say how many there are in all. */
  total?: number
  hasMore: boolean
  onMore: () => void
  /** True while the next part is on its way from the server. */
  loading?: boolean
  /** True when the last try failed: the list then waits for a press instead of trying again by itself. */
  failed?: boolean
  className?: string
}

/**
 * The end of a long list. The next part loads by itself shortly before the reader gets here; the button is
 * for keyboards, slow phones and a failed load. Says how much of the list is on screen.
 */
export function LoadMore({
  shown,
  total,
  hasMore,
  onMore,
  loading = false,
  failed = false,
  className,
}: LoadMoreProps) {
  const { t } = useTranslation()
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const end = ref.current
    if (!end || !hasMore || loading || failed || typeof IntersectionObserver === 'undefined') return
    const watcher = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) onMore()
      },
      { rootMargin: '600px 0px' },
    )
    watcher.observe(end)
    return () => watcher.disconnect()
    // `shown` restarts the watch after each part, in case the end is still in view on a tall screen.
  }, [hasMore, loading, failed, onMore, shown])

  if (shown === 0 && !hasMore) return null
  return (
    <div
      ref={ref}
      data-testid="load-more"
      className={cn(
        'no-print flex flex-wrap items-center justify-center gap-3 py-2 text-center',
        className,
      )}
    >
      {shown > 0 && (
        <p className="text-muted-foreground text-sm" role="status">
          {!hasMore
            ? t('common.list.all', { count: shown })
            : total === undefined
              ? t('common.list.shown', { count: shown })
              : t('common.list.shownOf', { shown, total })}
        </p>
      )}
      {hasMore && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="touch-target"
          loading={loading}
          onClick={onMore}
        >
          {t('common.list.more')}
        </Button>
      )}
    </div>
  )
}
