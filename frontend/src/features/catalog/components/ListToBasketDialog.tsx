import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { AlertTriangle, X } from 'lucide-react'
import { TEXTAREA_CLASS } from '@/components/formStyles'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useCartStore } from '@/features/cart/store'
import { useVegetableName } from '@/hooks/useVegetableName'
import { formatPrice, sumMoney } from '@/lib/money'
import { translatePackLabel } from '@/lib/i18nFormatters'
import {
  LIST_MAX_CHARS,
  planList,
  useReadShoppingList,
  type ListLineDto,
  type PlannedLine,
} from '../listToBasket'
import type { PublicVegetable } from '../types'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  catalog: PublicVegetable[]
  /** Phase 5.10: lines the assistant already read; the dialog opens straight on the check step. */
  initialLines?: ListLineDto[] | null
}

/**
 * Phase 4.4: the customer types or pastes their list, sees what we understood, removes anything
 * wrong, and only then adds it to the basket. Rules only — no AI.
 */
export function ListToBasketDialog({ open, onOpenChange, catalog, initialLines }: Props) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const addItem = useCartStore((s) => s.addItem)
  const read = useReadShoppingList()
  const [text, setText] = useState('')
  const [readPlanned, setPlanned] = useState<PlannedLine[] | null>(null)
  const fromAssistant = useMemo(
    () => (initialLines && initialLines.length > 0 ? planList(initialLines, catalog) : null),
    [initialLines, catalog],
  )
  const [editingAssistantList, setEditingAssistantList] = useState(false)
  const planned = readPlanned ?? (editingAssistantList ? null : fromAssistant)
  const [removed, setRemoved] = useState<Set<number>>(new Set())

  const close = (next: boolean) => {
    if (!next) {
      setPlanned(null)
      setRemoved(new Set())
      setEditingAssistantList(false)
      read.reset()
    }
    onOpenChange(next)
  }

  const handleRead = () => {
    read.mutate(text, {
      onSuccess: (res) => {
        setRemoved(new Set())
        setPlanned(planList(res.lines, catalog))
      },
    })
  }

  const toAdd = useMemo(
    () => (planned ?? []).flatMap((p, i) => (p.kind === 'ok' && !removed.has(i) ? [p] : [])),
    [planned, removed],
  )
  const notAdded = (planned ?? []).filter((p) => p.kind !== 'ok')
  const total = sumMoney(toAdd.map((p) => p.total))

  const handleAdd = () => {
    for (const p of toAdd) {
      addItem({
        vegetableId: String(p.veg.id),
        unitId: String(p.option.unitId),
        count: p.count,
        nameEn: p.veg.nameEn,
        nameMr: p.veg.nameMr ?? undefined,
        nameHi: p.veg.nameHi ?? undefined,
        unitLabel: p.option.label,
        pricePerUnit: String(p.option.price),
        quantityInBaseUnit: String(p.option.quantityInBaseUnit),
        availableStock:
          p.veg.availableStock !== undefined && p.veg.availableStock !== null
            ? String(p.veg.availableStock)
            : undefined,
      })
    }
    toast.success(t('shopList.added', { count: toAdd.length }))
    setText('')
    close(false)
    window.dispatchEvent(new Event('tazatokri:open-cart'))
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-lg" data-testid="list-dialog">
        <DialogHeader>
          <DialogTitle>{t('shopList.title')}</DialogTitle>
          <DialogDescription>
            {planned ? t('shopList.reviewHint') : t('shopList.hint')}
          </DialogDescription>
        </DialogHeader>

        {!planned ? (
          <div className="space-y-2">
            <label htmlFor="shop-list-text" className="sr-only">
              {t('shopList.title')}
            </label>
            <textarea
              id="shop-list-text"
              data-testid="list-text"
              className={TEXTAREA_CLASS}
              rows={7}
              maxLength={LIST_MAX_CHARS}
              placeholder={t('shopList.placeholder')}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            {read.isError && (
              <p role="alert" className="text-tomato text-sm font-medium">
                {t('shopList.readFailed')}
              </p>
            )}
            <p className="text-muted-foreground text-xs">{t('shopList.privacy')}</p>
          </div>
        ) : (
          <div className="space-y-4">
            {toAdd.length === 0 && notAdded.length === 0 && (
              <p className="text-sm">{t('shopList.nothingFound')}</p>
            )}
            {planned.some((p) => p.kind === 'ok') && (
              <ul className="divide-border divide-y" data-testid="list-matched">
                {planned.map((p, i) =>
                  p.kind !== 'ok' || removed.has(i) ? null : (
                    <li
                      key={i}
                      className="flex items-start gap-2 py-2.5"
                      data-testid={`list-line-${p.veg.id}`}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold break-words">{name(p.veg)}</p>
                        <p className="text-sm">
                          {translatePackLabel(p.option.label, t)} × {p.count} ·{' '}
                          <span className="font-semibold">{formatPrice(p.total)}</span>
                        </p>
                        <p className="text-muted-foreground text-xs break-words">
                          {t('shopList.youWrote', { text: p.line.text })}
                        </p>
                        {(p.check || p.limited) && (
                          <p className="text-turmeric-foreground mt-0.5 flex items-center gap-1 text-xs font-medium">
                            <AlertTriangle className="size-3.5 shrink-0" aria-hidden />
                            {p.limited ? t('shopList.limited') : t('shopList.check')}
                          </p>
                        )}
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-11 shrink-0"
                        aria-label={t('shopList.remove', { name: name(p.veg) })}
                        onClick={() => setRemoved((s) => new Set(s).add(i))}
                      >
                        <X className="size-4" aria-hidden />
                      </Button>
                    </li>
                  ),
                )}
              </ul>
            )}
            {notAdded.length > 0 && (
              <div className="bg-muted/50 space-y-1 rounded-lg p-3" data-testid="list-not-added">
                <p className="text-sm font-semibold">{t('shopList.notAddedTitle')}</p>
                <ul className="space-y-1 text-sm">
                  {notAdded.map((p, i) => (
                    <li key={i}>
                      <span className="font-medium">{p.veg ? name(p.veg) : p.line.text}</span>
                      {' — '}
                      {p.kind === 'unmatched'
                        ? t('shopList.unmatched')
                        : p.kind === 'outOfStock'
                          ? t('shopList.outOfStock')
                          : t('shopList.notSold')}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        <DialogFooter sticky>
          {!planned ? (
            <Button
              type="button"
              disabled={!text.trim() || catalog.length === 0}
              loading={read.isPending}
              onClick={handleRead}
              data-testid="list-read"
            >
              {read.isPending ? t('shopList.reading') : t('shopList.read')}
            </Button>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                onClick={() => {
                  if (!readPlanned && fromAssistant && initialLines) {
                    setText(initialLines.map((l) => l.text).join('\n'))
                    setEditingAssistantList(true)
                  }
                  setPlanned(null)
                }}
              >
                {t('shopList.edit')}
              </Button>
              <Button
                type="button"
                className="min-h-11"
                disabled={toAdd.length === 0}
                onClick={handleAdd}
                data-testid="list-add"
              >
                {t('shopList.add', { count: toAdd.length, total: formatPrice(total) })}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
