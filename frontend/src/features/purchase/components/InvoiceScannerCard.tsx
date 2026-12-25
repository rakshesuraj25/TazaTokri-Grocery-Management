import { useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { AlertTriangle, CheckCircle2, ScanText, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { AiMark, AiSpark } from '@/components/AiMark'
import { TEXTAREA_CLASS } from '@/components/formStyles'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAiStatus, useExtractPurchaseInvoice } from '@/features/ai/hooks'
import { assistantErrorText } from '@/features/assistant/errorText'
import type { PurchaseInvoiceDraftDto, PurchaseInvoiceDraftLineDto } from '@/features/ai/types'
import type { VegetableResponse } from '@/features/catalog/types'
import { useVegetableName } from '@/hooks/useVegetableName'
import { cropPhoto, type CropBox } from '@/lib/cropPhoto'
import { fmtDate } from '@/lib/dates'
import { translateUnit } from '@/lib/i18nFormatters'
import { formatInr } from '@/lib/money'
import { cn } from '@/lib/utils'
import { PhotoCropper } from './PhotoCropper'

/** Starts on the middle of the bill: the name, phone and bank details are usually at the top and bottom. */
const FIRST_BOX: CropBox = { left: 0.05, top: 0.25, right: 0.95, bottom: 0.8 }

export interface VerifiedPurchaseDraftPayload {
  matchedSupplierId: number | null
  supplierName: string | null
  purchaseDate: string | null
  transportCost: string
  note: string
  items: Array<{
    vegetableId: number
    quantity: string
    ratePerUnit: string
  }>
  /** What the photo reader read, before anyone corrected it. Compared with the saved purchase later. */
  photoRead?: { id: number; lines: PurchaseInvoiceDraftLineDto[] }
}

interface InvoiceScannerCardProps {
  vegetables: VegetableResponse[]
  onApplyToForm: (payload: VerifiedPurchaseDraftPayload) => void
}

export function InvoiceScannerCard({ vegetables, onApplyToForm }: InvoiceScannerCardProps) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const aiStatus = useAiStatus()
  const extractInvoice = useExtractPurchaseInvoice()

  const [expanded, setExpanded] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [box, setBox] = useState<CropBox>(FIRST_BOX)
  const [boxChecked, setBoxChecked] = useState(false)
  const imageRef = useRef<HTMLImageElement>(null)
  const [rawText, setRawText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [draft, setDraft] = useState<PurchaseInvoiceDraftDto | null>(null)
  const [editableLines, setEditableLines] = useState<PurchaseInvoiceDraftLineDto[]>([])

  const handleExtract = async () => {
    setError(null)
    if (!selectedFile && !rawText.trim()) {
      setError(t('ai.invoiceInputRequired'))
      return
    }

    let photo: Blob | undefined
    if (selectedFile) {
      try {
        if (!imageRef.current?.naturalWidth) throw new Error('photo not loaded')
        photo = await cropPhoto(imageRef.current, box)
      } catch {
        setError(t('ai.photoUnreadable'))
        return
      }
    }

    extractInvoice.mutate(
      { photo, rawText },
      {
        onSuccess: (res) => {
          setDraft(res)
          // An amount that could not be read stays empty, so it is never taken for a real 0.
          setEditableLines(
            res.items.map((l) => ({
              ...l,
              quantity: Number(l.quantity) > 0 ? l.quantity : '',
              ratePerUnit: Number(l.ratePerUnit) > 0 ? l.ratePerUnit : '',
            })),
          )
        },
        onError: (err) => {
          setError(assistantErrorText(t, err))
        },
      },
    )
  }

  const handleLineVegetableChange = (idx: number, vegIdStr: string) => {
    const vegId = Number(vegIdStr)
    const found = vegetables.find((v) => Number(v.id) === vegId)
    setEditableLines((prev) =>
      prev.map((line, i) =>
        i === idx
          ? {
              ...line,
              vegetableId: found ? found.id : null,
              matchedVegetableName: found ? found.nameEn : null,
              baseUnit: found ? found.baseUnit : null,
              matched: Boolean(found),
              confidence: found ? 'MANUAL' : 'UNMATCHED',
            }
          : line,
      ),
    )
  }

  const handleLineFieldChange = (idx: number, field: 'quantity' | 'ratePerUnit', val: string) => {
    setEditableLines((prev) =>
      prev.map((line, i) => {
        if (i !== idx) return line
        const next = { ...line, [field]: val, unclear: false }
        const q = Number(next.quantity) || 0
        const r = Number(next.ratePerUnit) || 0
        next.calculatedLineTotal = (q * r).toFixed(2)
        return next
      }),
    )
  }

  const handleRemoveLine = (idx: number) => {
    setEditableLines((prev) => prev.filter((_, i) => i !== idx))
  }

  const handleApplyDraft = () => {
    if (!draft) return
    const unmatched = editableLines.filter((l) => !l.vegetableId || Number(l.vegetableId) <= 0)
    if (unmatched.length > 0) {
      setError(t('ai.resolveUnmatchedBeforeApply'))
      return
    }
    if (editableLines.length === 0) {
      setError(t('ai.noLinesToApply'))
      return
    }

    const noteParts: string[] = ['AI Invoice Draft Verified']
    if (draft.invoiceNumber) noteParts.push(`Inv #${draft.invoiceNumber}`)
    if (draft.supplierName && !draft.matchedSupplierId) {
      noteParts.push(`Supplier: ${draft.supplierName}`)
    }

    onApplyToForm({
      matchedSupplierId: draft.matchedSupplierId ? Number(draft.matchedSupplierId) : null,
      supplierName: draft.supplierName,
      purchaseDate: draft.invoiceDate,
      transportCost: String(draft.transportCost ?? '0'),
      note: noteParts.join(' • '),
      items: editableLines.map((l) => ({
        vegetableId: Number(l.vegetableId),
        quantity: String(l.quantity),
        ratePerUnit: String(l.ratePerUnit),
      })),
      photoRead: draft.readId ? { id: draft.readId, lines: draft.items } : undefined,
    })

    toast.success(t('ai.draftLoadedIntoForm'))
  }

  const readsPhotos = aiStatus.data?.billPhotos === true
  const score = aiStatus.data?.photoScore
  const toCheck = editableLines.filter((l) => l.unclear).length

  return (
    <Card data-testid="ai-invoice-scanner-card" className="space-y-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 basis-64 items-center gap-3">
          <AiMark size="lg" />
          <div className="min-w-0">
            <h2 className="font-display text-base leading-tight font-bold">
              {t('ai.invoiceScannerTitle')}
            </h2>
            <p className="text-muted-foreground text-sm">{t('ai.invoiceScannerSubtitle')}</p>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
        >
          {expanded ? <X aria-hidden /> : <ScanText aria-hidden />}
          {expanded ? t('common.close') : t('ai.openInvoiceScanner')}
        </Button>
      </div>

      {expanded && (
        <div className="space-y-4 border-t pt-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ai-invoice-file">{t('ai.uploadInvoiceFile')}</Label>
              <Input
                id="ai-invoice-file"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={!readsPhotos}
                onChange={(e) => {
                  setSelectedFile(e.target.files?.[0] ?? null)
                  setBox(FIRST_BOX)
                  setBoxChecked(false)
                  setError(null)
                }}
              />
              {!readsPhotos && <p className="text-muted-foreground text-sm">{t('ai.photosOff')}</p>}
              {readsPhotos && !!score && score.bills > 0 && (
                <p className="text-muted-foreground text-sm" data-testid="photo-score">
                  {t('ai.photoScore', { ...score })}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ai-invoice-text">{t('ai.pasteInvoiceText')}</Label>
              <textarea
                id="ai-invoice-text"
                rows={4}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder={
                  'Supplier: Shri Ganesh Traders\nTransport: 150\nTotal: 2200\nOnion | 50 kg | 25 | 1250\nTomato | 25 kg | 32 | 800'
                }
                className={TEXTAREA_CLASS}
              />
            </div>
          </div>

          {selectedFile && (
            <div className="space-y-2">
              <p className="text-sm font-medium" id="crop-help">
                {t('ai.cropHelp')}
              </p>
              <PhotoCropper
                file={selectedFile}
                box={box}
                onChange={setBox}
                imageRef={imageRef}
                onUnreadable={() => setError(t('ai.photoUnreadable'))}
              />
              <label className="flex min-h-11 items-center gap-2.5 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={boxChecked}
                  onChange={(e) => setBoxChecked(e.target.checked)}
                  className="accent-primary size-5 shrink-0"
                />
                {t('ai.boxChecked')}
              </label>
            </div>
          )}

          <Button
            type="button"
            loading={extractInvoice.isPending}
            disabled={!!selectedFile && !boxChecked}
            onClick={() => void handleExtract()}
          >
            {selectedFile ? <AiSpark /> : <ScanText aria-hidden />}
            {t('ai.extractDraftBtn')}
          </Button>

          {error && (
            <p
              role="alert"
              className="bg-tomato-light text-tomato rounded-lg p-3 text-sm font-medium"
            >
              {error}
            </p>
          )}

          {draft && (
            <div data-testid="ai-invoice-draft-review" className="space-y-3 border-t pt-4">
              {(toCheck > 0 || draft.totalMismatch) && (
                <div
                  role="alert"
                  className="bg-turmeric-light text-turmeric-foreground space-y-1 rounded-lg p-3 text-sm"
                >
                  {[
                    toCheck > 0 && t('ai.linesToCheck', { count: toCheck }),
                    draft.totalMismatch && t('ai.totalsDiffer'),
                  ]
                    .filter((w): w is string => Boolean(w))
                    .map((w) => (
                      <p key={w} className="flex items-start gap-1.5 font-medium">
                        <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
                        <span>{w}</span>
                      </p>
                    ))}
                </div>
              )}

              <dl className="bg-surface-subtle grid grid-cols-2 gap-3 rounded-lg p-3 text-sm md:grid-cols-4">
                <DraftFact label={t('staff.purchase.supplier')}>
                  {draft.supplierName ?? '—'}{' '}
                  {draft.matchedSupplierId ? (
                    <Badge variant="success">{t('ai.matched')}</Badge>
                  ) : null}
                </DraftFact>
                <DraftFact label={t('staff.purchase.purchaseDate')}>
                  {draft.invoiceDate ? fmtDate(draft.invoiceDate) : '—'}
                </DraftFact>
                <DraftFact label={t('staff.purchase.transportCost')}>
                  {formatInr(draft.transportCost)}
                </DraftFact>
                <DraftFact label={t('ai.calcVsInvoiceTotal')}>
                  <span className={draft.totalMismatch ? 'text-tomato' : 'text-primary'}>
                    {formatInr(draft.calculatedGrandTotal)}
                    {draft.invoiceGrandTotal != null
                      ? ` / ${formatInr(draft.invoiceGrandTotal)}`
                      : ''}
                  </span>
                </DraftFact>
              </dl>

              <div className="space-y-2">
                {editableLines.map((line, idx) => (
                  <div
                    key={`${line.rawItemName}-${idx}`}
                    className={cn(
                      'grid grid-cols-[1fr_1fr_auto] items-center gap-2 rounded-lg border p-2.5 md:grid-cols-[1fr_1.2fr_7rem_7rem_2.75rem]',
                      (!line.matched || line.unclear) && 'border-turmeric bg-turmeric-light/30',
                    )}
                  >
                    <div className="min-w-0 max-md:col-span-3">
                      <span className="text-muted-foreground block text-xs">
                        {t('ai.wordsOnBill')}
                      </span>
                      <span className="text-sm font-semibold break-words">{line.rawItemName}</span>
                      {!line.matched && (
                        <Badge variant="warning" className="ml-1.5">
                          {t('ai.notMatched')}
                        </Badge>
                      )}
                      {line.unclear && (
                        <Badge variant="warning" className="ml-1.5">
                          {t('ai.checkLine')}
                        </Badge>
                      )}
                    </div>

                    <select
                      aria-label={t('ai.mapVegetable', { name: line.rawItemName })}
                      value={line.vegetableId ?? 0}
                      onChange={(e) => handleLineVegetableChange(idx, e.target.value)}
                      className="border-input bg-card h-11 w-full min-w-0 rounded-lg border px-3 text-base max-md:col-span-3 sm:text-sm"
                    >
                      <option value={0}>{t('purchases.chooseVegetable')}</option>
                      {vegetables.map((v) => (
                        <option key={String(v.id)} value={v.id}>
                          {name(v)} ({translateUnit(v.baseUnit, t)})
                        </option>
                      ))}
                    </select>

                    <Input
                      type="number"
                      inputMode="decimal"
                      step="0.1"
                      min="0.001"
                      value={String(line.quantity)}
                      onChange={(e) => handleLineFieldChange(idx, 'quantity', e.target.value)}
                      aria-label={t('ai.quantityFor', { name: line.rawItemName })}
                    />
                    <Input
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      min="0.01"
                      value={String(line.ratePerUnit)}
                      onChange={(e) => handleLineFieldChange(idx, 'ratePerUnit', e.target.value)}
                      aria-label={t('ai.rateFor', { name: line.rawItemName })}
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveLine(idx)}
                      aria-label={t('ai.removeLine', { name: line.rawItemName })}
                      className="touch-target text-muted-foreground hover:bg-tomato-light hover:text-tomato inline-flex items-center justify-center rounded-lg transition-colors"
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex justify-end">
                <Button type="button" onClick={handleApplyDraft}>
                  <CheckCircle2 aria-hidden />
                  {t('ai.loadDraftIntoPurchaseForm')}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  )
}

function DraftFact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-muted-foreground text-xs">{label}</dt>
      <dd className="font-semibold break-words">{children}</dd>
    </div>
  )
}
