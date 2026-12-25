import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AlertTriangle, CheckCircle2, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { AiMark, AiSpark } from '@/components/AiMark'
import { Field } from '@/components/Field'
import { FormMessage } from '@/components/FormMessage'
import { SELECT_CLASS, TEXTAREA_CLASS } from '@/components/formStyles'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useAiStatus, useExtractQuickSaleList } from '@/features/ai/hooks'
import type { QuickSaleDraftDto, QuickSaleDraftLineDto } from '@/features/ai/types'
import type { StaffCatalogItem } from '@/features/catalog/types'
import { useVegetableName } from '@/hooks/useVegetableName'
import { toApiError } from '@/lib/api'
import { translateUnit } from '@/lib/i18nFormatters'
import { dec, formatInr, formatQty } from '@/lib/money'
import { cn } from '@/lib/utils'
import { canSellItem } from '../quickSaleHelpers'

interface AiQuickSaleAssistantDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  catalog: StaffCatalogItem[]
  onLoadIntoBill: (items: Array<{ item: StaffCatalogItem; quantity: string }>) => void
}

/** Google's AI (or our own word matcher) reads a customer's list; a person checks it before it is billed. */
export function AiQuickSaleAssistantDialog({
  open,
  onOpenChange,
  catalog,
  onLoadIntoBill,
}: AiQuickSaleAssistantDialogProps) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const aiStatus = useAiStatus(open)
  const extractList = useExtractQuickSaleList()

  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [rawText, setRawText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [draft, setDraft] = useState<QuickSaleDraftDto | null>(null)
  const [editableLines, setEditableLines] = useState<QuickSaleDraftLineDto[]>([])
  const catalogById = new Map(catalog.map((c) => [String(c.id), c]))
  const readsPhotos = aiStatus.data?.configured !== false

  const handleExtract = () => {
    setError(null)
    if (!selectedFile && !rawText.trim()) {
      setError(t('ai.quickSaleInputRequired'))
      return
    }

    extractList.mutate(
      { file: selectedFile, rawText },
      {
        onSuccess: (res) => {
          setDraft(res)
          setEditableLines(res.items)
        },
        onError: (err) => {
          setError(toApiError(err).message)
        },
      },
    )
  }

  const changeLine = (
    idx: number,
    change: (line: QuickSaleDraftLineDto) => QuickSaleDraftLineDto,
  ) => setEditableLines((prev) => prev.map((line, i) => (i === idx ? change(line) : line)))

  const lineTotal = (quantity: string | number, price: string | number | null | undefined) =>
    price === null || price === undefined
      ? null
      : dec(quantity || 0)
          .mul(dec(price))
          .toFixed(2)

  const handleVegetableChange = (idx: number, vegId: string) => {
    const found = catalogById.get(vegId)
    changeLine(idx, (line) => ({
      ...line,
      vegetableId: found?.id ?? null,
      matchedVegetableName: found?.nameEn ?? null,
      matchedNameMr: found?.nameMr,
      matchedNameHi: found?.nameHi,
      baseUnit: found?.baseUnit ?? null,
      currentUnitPrice: found?.pricePerUnit ?? null,
      estimatedLineTotal: found ? lineTotal(line.quantity, found.pricePerUnit) : null,
      availableStock: found?.stock ?? null,
      stockSufficient: found ? dec(found.stock).gte(dec(line.quantity || 0)) : false,
      matched: Boolean(found),
      confidence: found ? 'MANUAL' : 'UNMATCHED',
    }))
  }

  const handleQtyChange = (idx: number, quantity: string) =>
    changeLine(idx, (line) => ({
      ...line,
      quantity,
      estimatedLineTotal: lineTotal(quantity, line.currentUnitPrice),
      stockSufficient:
        dec(quantity || 0).gt(0) && dec(line.availableStock ?? 0).gte(dec(quantity || 0)),
    }))

  const handleRemoveLine = (idx: number) =>
    setEditableLines((prev) => prev.filter((_, i) => i !== idx))

  /** Why a line cannot go into the bill as it is, in the reader's language. */
  const lineProblem = (line: QuickSaleDraftLineDto): string | null => {
    const item = catalogById.get(String(line.vegetableId))
    if (!item) return t('ai.lineChoose')
    if (!item.available) return t('staff.sale.aiLineUnavailable')
    if (item.pricePerUnit === null || item.pricePerUnit === undefined) return t('ai.lineNoPrice')
    const stock = dec(item.stock)
    if (stock.lte(0)) return t('ai.lineOut')
    if (dec(line.quantity || 0).gt(stock)) {
      return t('ai.lineShort', {
        qty: `${formatQty(item.stock)} ${translateUnit(item.baseUnit, t)}`,
      })
    }
    return null
  }

  const toLoad = editableLines.flatMap((line) => {
    const item = catalogById.get(String(line.vegetableId))
    const wanted = dec(line.quantity || 0)
    if (!item || !canSellItem(item) || wanted.lte(0)) return []
    const stock = dec(item.stock)
    const quantity = (wanted.gt(stock) ? stock : wanted).toFixed(3).replace(/\.?0+$/, '')
    return [{ item, quantity }]
  })

  const handleConfirmLoad = () => {
    setError(null)
    if (toLoad.length === 0) {
      setError(t('ai.noSellableItemsInDraft'))
      return
    }
    onLoadIntoBill(toLoad)
    toast.success(t('ai.quickSaleLoadedToast', { count: toLoad.length }))
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2.5">
            <AiMark />
            {t('ai.quickSaleAssistantTitle')}
          </DialogTitle>
          <DialogDescription>{t('ai.quickSaleAssistantDesc')}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field id="ai-quicksale-text" label={t('ai.typeOrPasteCustomerList')}>
              <textarea
                id="ai-quicksale-text"
                rows={4}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder={'2 kg onion\n500 g tomato\n1 bunch kothimbir\n1 किलो बटाटा'}
                className={TEXTAREA_CLASS}
              />
            </Field>
            <Field
              id="ai-quicksale-file"
              label={t('ai.uploadCustomerListImage')}
              hint={readsPhotos ? undefined : t('ai.photosOff')}
            >
              <Input
                id="ai-quicksale-file"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={!readsPhotos}
                onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
              />
            </Field>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant={draft ? 'outline' : 'default'}
              loading={extractList.isPending}
              onClick={handleExtract}
            >
              <AiSpark />
              {t('ai.parseCustomerListBtn')}
            </Button>
            {draft && (
              <span className="text-muted-foreground text-sm">
                {t('ai.linesFound', {
                  matched: draft.matchedCount,
                  total: draft.totalExtractedCount,
                })}
              </span>
            )}
          </div>

          {draft && (
            <ul data-testid="ai-quicksale-draft-review" className="space-y-2">
              {editableLines.map((line, idx) => {
                const problem = lineProblem(line)
                return (
                  <li
                    key={`${line.rawLineText}-${idx}`}
                    className={cn(
                      'grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 rounded-lg border p-2.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_6.5rem_5rem_2.75rem]',
                      problem && 'border-turmeric bg-turmeric-light/30',
                    )}
                  >
                    <div className="min-w-0 max-sm:col-span-3">
                      <span className="text-muted-foreground block text-xs">
                        {t('ai.wordsInList')}
                      </span>
                      <span className="text-sm font-semibold break-words">{line.rawLineText}</span>
                    </div>
                    <select
                      aria-label={t('ai.mapVegetable', { name: line.rawLineText })}
                      value={line.vegetableId ?? 0}
                      onChange={(e) => handleVegetableChange(idx, e.target.value)}
                      className={cn(SELECT_CLASS, 'min-w-0 max-sm:col-span-3')}
                    >
                      <option value={0}>{t('ai.notMatched')}</option>
                      {catalog.map((v) => (
                        <option key={String(v.id)} value={v.id}>
                          {name(v)} · {formatQty(v.stock)} {translateUnit(v.baseUnit, t)}
                        </option>
                      ))}
                    </select>
                    <Input
                      type="number"
                      inputMode="decimal"
                      step="0.1"
                      min="0.001"
                      value={String(line.quantity)}
                      onChange={(e) => handleQtyChange(idx, e.target.value)}
                      aria-label={t('ai.quantityFor', { name: line.rawLineText })}
                    />
                    <span className="money-num text-right text-sm font-bold">
                      {line.estimatedLineTotal === null ? '—' : formatInr(line.estimatedLineTotal)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveLine(idx)}
                      aria-label={t('ai.removeLine', { name: line.rawLineText })}
                      className="touch-target text-muted-foreground hover:bg-tomato-light hover:text-tomato inline-flex items-center justify-center rounded-lg transition-colors"
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </button>
                    {problem && (
                      <p className="text-turmeric-foreground col-span-full flex items-start gap-1.5 text-sm font-medium">
                        <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
                        {problem}
                      </p>
                    )}
                  </li>
                )
              })}
            </ul>
          )}

          {error && <FormMessage tone="error">{error}</FormMessage>}
        </div>

        <DialogFooter sticky>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          {draft && editableLines.length > 0 && (
            <Button type="button" onClick={handleConfirmLoad}>
              <CheckCircle2 className="size-4" aria-hidden />
              {t('ai.addConfirmedToQuickSaleBtn', { count: toLoad.length })}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
