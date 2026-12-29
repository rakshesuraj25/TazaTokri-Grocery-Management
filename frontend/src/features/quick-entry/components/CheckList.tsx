import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ListChecks, X } from 'lucide-react'
import { Panel } from '@/components/Panel'
import { SidePanel, SidePanelBody, SidePanelFooter } from '@/components/SidePanel'
import { VegetableImage } from '@/components/VegetableImage'
import { Button } from '@/components/ui/button'
import type { StaffCatalogItem } from '@/features/catalog/types'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { useVegetableName } from '@/hooks/useVegetableName'
import { dockBottom } from '@/lib/dock'

export interface CheckRow {
  vegetable: StaffCatalogItem
  /** Old and new price, or amount and rate. */
  value: ReactNode
  /** What to look at once more, such as "below what you paid". */
  warnings: string[]
}

interface CheckListProps {
  title: string
  rows: CheckRow[]
  /** Shown while nothing is filled in. Only on a PC, where the list has its own place. */
  empty: string
  onOpen: (id: number) => void
  onRemove: (id: number) => void
  onClear: () => void
  /** Below the rows: the supplier, the total, the button that saves. */
  footer: ReactNode
  /** One line for the bar on a phone. */
  summary: ReactNode
}

/**
 * What is filled in but not saved, to look at once more. On a PC it stands beside the board; on a phone a bar at the
 * bottom opens it. Nothing is saved without it.
 */
export function CheckList({
  title,
  rows,
  empty,
  onOpen,
  onRemove,
  onClear,
  footer,
  summary,
}: CheckListProps) {
  const { t } = useTranslation()
  const isWide = useMediaQuery('(min-width: 1024px)')
  const [isOpen, setIsOpen] = useState(false)
  const list = (
    <ul className="divide-border/70 divide-y" data-testid="check-list">
      {rows.map((row) => (
        <Row key={row.vegetable.id} row={row} onOpen={onOpen} onRemove={onRemove} />
      ))}
    </ul>
  )
  const clear = rows.length > 1 && (
    <Button type="button" variant="ghost" size="sm" onClick={onClear}>
      {t('quickEntry.clearAll')}
    </Button>
  )

  if (isWide)
    return (
      <Panel title={title} icon={<ListChecks aria-hidden />} action={clear} className="min-h-0">
        {rows.length === 0 ? (
          <p className="text-muted-foreground text-sm">{empty}</p>
        ) : (
          <>
            <div className="-mx-2 min-h-24 overflow-y-auto px-2">{list}</div>
            <div className="border-border space-y-3 border-t pt-3">{footer}</div>
          </>
        )}
      </Panel>
    )

  if (rows.length === 0) return null
  return (
    <>
      <div
        ref={dockBottom}
        className="bg-card border-border sticky bottom-[calc(var(--tabbar,env(safe-area-inset-bottom))+0.75rem)] z-20 flex items-center gap-3 rounded-xl border p-3 shadow-lg"
      >
        <div className="min-w-0 flex-1 text-sm leading-snug font-semibold">{summary}</div>
        <Button type="button" size="lg" onClick={() => setIsOpen(true)} data-testid="open-check">
          <ListChecks aria-hidden />
          {t('quickEntry.checkAndSave')}
        </Button>
      </div>
      <SidePanel open={isOpen} onOpenChange={setIsOpen} title={title}>
        <SidePanelBody>
          {list}
          <div className="flex justify-end">{clear}</div>
        </SidePanelBody>
        <SidePanelFooter>{footer}</SidePanelFooter>
      </SidePanel>
    </>
  )
}

function Row({
  row: { vegetable, value, warnings },
  onOpen,
  onRemove,
}: {
  row: CheckRow
  onOpen: (id: number) => void
  onRemove: (id: number) => void
}) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const id = Number(vegetable.id)
  return (
    <li className="flex items-center gap-1 py-1.5" data-testid={`check-${id}`}>
      <button
        type="button"
        onClick={() => onOpen(id)}
        className="hover:bg-secondary/60 -ml-1.5 flex min-h-12 min-w-0 flex-1 items-center gap-2.5 rounded-lg px-1.5 text-left"
      >
        <VegetableImage
          nameEn={vegetable.nameEn}
          imageUrl={vegetable.imageUrl}
          category={vegetable.category}
          alt=""
          size="xs"
        />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span className="text-sm leading-tight font-semibold break-words">
              {name(vegetable)}
            </span>
            <span className="money-num text-sm whitespace-nowrap">{value}</span>
          </span>
          {warnings.map((warning) => (
            <span
              key={warning}
              className="text-turmeric-foreground block text-xs leading-snug font-medium"
            >
              {warning}
            </span>
          ))}
        </span>
      </button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={() => onRemove(id)}
        aria-label={t('quickEntry.removeOne', { name: name(vegetable) })}
        className="text-muted-foreground size-9 shrink-0 pointer-coarse:size-11"
      >
        <X aria-hidden />
      </Button>
    </li>
  )
}
