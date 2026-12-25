import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

/**
 * A list inside a card: the first few lines, and a button for the rest. The card grows with the page
 * instead of getting a scrollbar of its own.
 */
export function ShortList<T>({
  items,
  children,
  limit = 6,
  className,
}: {
  items: T[]
  /** Draws one line; must return an <li> with a key. */
  children: (item: T) => ReactNode
  limit?: number
  className?: string
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const visible = open ? items : items.slice(0, limit)
  return (
    <div>
      <ul className={cn('divide-border/70 divide-y text-sm', className)}>
        {visible.map(children)}
      </ul>
      {items.length > limit && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="touch-target mt-1 -ml-2"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? t('common.list.less') : t('common.list.showAll', { count: items.length })}
        </Button>
      )}
    </div>
  )
}
